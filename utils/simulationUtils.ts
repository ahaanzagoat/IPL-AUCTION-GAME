import { Team, Player, MatchResult, Role } from '../types';

// Helper to generate a round-robin schedule
export const generateSchedule = (teams: Team[]): { id: string, teamA: string, teamB: string }[] => {
    const schedule: { id: string, teamA: string, teamB: string }[] = [];
    for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
            schedule.push({
                id: `match_${i}_${j}`,
                teamA: teams[i].id,
                teamB: teams[j].id
            });
        }
    }
    return schedule.sort(() => Math.random() - 0.5);
};

export const simulateMatch = (teamA: Team, teamB: Team): MatchResult => {
    // 1. Intelligent Playing XI Selection based on Roles and Rating
    const getPlayingXI = (team: Team) => {
        const squad = [...team.squad].sort((a, b) => b.rating - a.rating);
        const xi: Player[] = [];
        const usedIds = new Set<string>();

        const addPlayer = (p: Player) => { if(!usedIds.has(p.id)) { xi.push(p); usedIds.add(p.id); } };
        const getBestByRole = (role: Role, count: number) => squad.filter(p => p.role === role && !usedIds.has(p.id)).slice(0, count);
        const getBestByRoleInArray = (roles: Role[], count: number) => squad.filter(p => roles.includes(p.role) && !usedIds.has(p.id)).slice(0, count);

        // A balanced T20 Team: 1 WK, 3-5 Batters, 1-3 All Rounders, 3-5 Bowlers
        const wk = getBestByRole(Role.WICKET_KEEPER, 1);
        wk.forEach(addPlayer);

        const batters = getBestByRole(Role.BATTER, 4);
        batters.forEach(addPlayer);

        const allRounders = getBestByRole(Role.ALL_ROUNDER, 2);
        allRounders.forEach(addPlayer);

        const bowlers = getBestByRoleInArray([Role.BOWLER_PACE, Role.BOWLER_SPIN], 4);
        bowlers.forEach(addPlayer);

        // Fill remaining slots to reach 11
        let remaining = 11 - xi.length;
        if (remaining > 0) {
            // Prioritize bowlers for the bench if we don't have enough
            const remainingBowlers = squad.filter(p => !usedIds.has(p.id) && (p.role === Role.BOWLER_PACE || p.role === Role.BOWLER_SPIN || p.role === Role.ALL_ROUNDER));
            remainingBowlers.slice(0, remaining).forEach(addPlayer);
            
            remaining = 11 - xi.length;
            if (remaining > 0) {
                 const others = squad.filter(p => !usedIds.has(p.id)).slice(0, remaining);
                 others.forEach(addPlayer);
            }
        }
        
        return xi.slice(0, 11);
    };

    const xiA = getPlayingXI(teamA);
    const xiB = getPlayingXI(teamB);

    // Calculate Strengths
    const getStrength = (players: Player[]) => {
        const battingRating = players.reduce((sum, p) => sum + (p.role === Role.BATTER || p.role === Role.WICKET_KEEPER ? p.rating : (p.role === Role.ALL_ROUNDER ? p.rating * 0.8 : p.rating * 0.2)), 0);
        const bowlingRating = players.reduce((sum, p) => sum + (p.role === Role.BOWLER_PACE || p.role === Role.BOWLER_SPIN ? p.rating : (p.role === Role.ALL_ROUNDER ? p.rating * 0.8 : p.rating * 0.1)), 0);
        return { battingRating, bowlingRating };
    };

    const strA = getStrength(xiA);
    const strB = getStrength(xiB);

    // Realistic Scoring Algorithm
    // Adjusted to prevent excessive 250+ scores. Target median ~160-170.
    const pitchFactor = 0.95 + Math.random() * 0.15; // 0.95 to 1.10 (Less variance)
    
    const calcScore = (batStr: number, bowlStr: number) => {
        const base = 140; // Lowered base from 160
        const diff = batStr - bowlStr; 
        const ratingImpact = diff * 0.3; // Reduced multiplier from 0.4
        const luck = (Math.random() * 40) - 20; 
        
        let score = base + ratingImpact + luck;
        score = score * pitchFactor;
        
        // Clamp unrealistic scores. Max 230, Min 110.
        // Occasional high scores >230 are handled by not hard clamping too early, but let's soft clamp
        if (score > 230) score = 230 + (score - 230) * 0.3; 
        
        return Math.floor(Math.max(110, score));
    };

    const scoreA = calcScore(strA.battingRating, strB.bowlingRating);
    
    // Chasing Logic
    let scoreB = 0;
    let wicketsB = 0;
    
    const target = scoreA + 1;
    const pressure = scoreA > 190 ? 0.92 : (scoreA < 150 ? 1.05 : 1.0);
    
    const potentialB = calcScore(strB.battingRating, strA.bowlingRating) * pressure;
    
    if (potentialB >= target) {
        // Win
        scoreB = target + Math.floor(Math.random() * 6);
        const margin = potentialB - target;
        wicketsB = Math.floor(Math.random() * 5) + (margin < 15 ? 4 : 1); 
    } else {
        // Loss
        scoreB = Math.min(potentialB, target - 1);
        wicketsB = Math.floor(Math.random() * 4) + 6; 
    }
    
    wicketsB = Math.min(10, wicketsB);
    const wicketsA = Math.floor(Math.random() * 7) + (scoreA > 180 ? 2 : 3); 

    const winnerId = scoreA > scoreB ? teamA.id : teamB.id;

    // --- Performance Distribution ---
    const performances: { playerId: string, runs: number, balls: number, wickets: number, runsConceded: number }[] = [];

    const processInnings = (battingTeam: Player[], bowlingTeam: Player[], totalRuns: number, totalWickets: number) => {
        // Batting Stats
        let runsLeft = totalRuns;
        battingTeam.forEach((p, i) => {
            if (runsLeft <= 0) {
                 if(!performances.find(x=>x.playerId===p.id)) performances.push({playerId: p.id, runs: 0, balls: 0, wickets: 0, runsConceded: 0});
                 return;
            }
            
            const prob = Math.max(0.1, 1 - (i * 0.12)); 
            if (Math.random() < prob || i < 2) {
                let share = (p.rating / 100) * Math.random();
                if (i < 3) share *= 1.4;
                
                let runs = Math.floor(runsLeft * share);
                if (runs > 100 && Math.random() > 0.1) runs = 90; // Rare hundreds
                if (runs > runsLeft) runs = runsLeft;
                
                const sr = (110 + Math.random() * 80 + (p.rating - 80) * 1.5) / 100;
                const balls = Math.ceil(runs / sr);
                
                runsLeft -= runs;
                
                let perf = performances.find(x => x.playerId === p.id);
                if(!perf) {
                    perf = { playerId: p.id, runs: 0, balls: 0, wickets: 0, runsConceded: 0 };
                    performances.push(perf);
                }
                perf.runs = runs;
                perf.balls = balls;
            }
        });

        // Bowling Stats - STRICTLY Bowlers and All-Rounders
        const eligibleBowlers = bowlingTeam.filter(p => p.role === Role.BOWLER_PACE || p.role === Role.BOWLER_SPIN || p.role === Role.ALL_ROUNDER);
        
        // If team has no bowlers (impossible with good XI selection, but safety check), use eligible or anyone if strictly needed (but we filter below).
        const pool = eligibleBowlers.length >= 5 ? eligibleBowlers : bowlingTeam;

        const bowlersUsedCount = Math.min(pool.length, 5 + (Math.random() > 0.7 ? 1 : 0));
        const bowlersUsed = pool.sort(() => Math.random() - 0.5).slice(0, bowlersUsedCount);
        
        let wicketsLeft = totalWickets;
        let runsConcededLeft = totalRuns;
        
        bowlersUsed.forEach((p, i) => {
             // STRICT GUARD: Batters and Wicket Keepers CANNOT take wickets or bowl (unless they are ARs)
             if (p.role === Role.BATTER || p.role === Role.WICKET_KEEPER) return;

             let w = 0;
             if (wicketsLeft > 0) {
                 const wProb = (p.rating / 100); 
                 if (Math.random() < wProb) {
                     w = Math.floor(Math.random() * 3) + 1; 
                 }
                 if (w > wicketsLeft) w = wicketsLeft;
                 if (w > 5) w = 5; 
                 wicketsLeft -= w;
             }
             
             // Runs conceded distribution
             let rc = Math.floor(runsConcededLeft / bowlersUsedCount) + Math.floor(Math.random() * 15 - 7);
             if (rc < 12) rc = 12;
             
             let perf = performances.find(x => x.playerId === p.id);
             if(!perf) {
                perf = { playerId: p.id, runs: 0, balls: 0, wickets: 0, runsConceded: 0 };
                performances.push(perf);
             }
             perf.wickets = w;
             perf.runsConceded = rc;
        });
    };

    processInnings(xiA, xiB, scoreA, wicketsA);
    processInnings(xiB, xiA, scoreB, wicketsB);

    // Recalculate MOM
    let bestPlayerId = performances[0]?.playerId;
    let maxPoints = -100;
    
    performances.forEach(p => {
        const points = p.runs + (p.wickets * 25) + (p.runs >= 50 ? 10 : 0) + (p.wickets >= 3 ? 10 : 0) - (p.runsConceded > 45 ? 5 : 0);
        if (points > maxPoints) {
            maxPoints = points;
            bestPlayerId = p.playerId;
        }
    });

    return {
        id: Math.random().toString(36),
        teamAId: teamA.id,
        teamBId: teamB.id,
        scoreA,
        wicketsA,
        oversA: 20,
        scoreB,
        wicketsB,
        oversB: scoreB > scoreA ? Math.floor(Math.random() * 2) + 18.1 : 20,
        winnerId,
        momId: bestPlayerId || xiA[0].id,
        summary: scoreA > scoreB ? `${teamA.shortName} won by ${scoreA - scoreB} runs` : `${teamB.shortName} won by ${10 - wicketsB} wickets`,
        playerPerformances: performances
    };
};