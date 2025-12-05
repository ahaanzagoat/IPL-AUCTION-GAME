import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TEAMS, PLAYERS, INITIAL_PURSE, MAX_SQUAD_SIZE, MIN_SQUAD_SIZE, MAX_OVERSEAS } from './constants';
import { Team, Player, GamePhase, Bid, Country, Role, MatchResult, PointsTableEntry, SeasonStats, SaveData } from './types';
import PlayerCard from './components/PlayerCard';
import TeamLogo from './components/TeamLogo';
import { generateSchedule, simulateMatch } from './utils/simulationUtils';
import { getAuctioneerMessage, AuctioneerPersonality } from './services/geminiService';
import { Play, Eye, X, Clock, FastForward, Save, PlayCircle, SkipForward, Crown, Pause, AlertTriangle, Shield, ArrowRight, Trash2, Activity, Trophy, Mic, NotebookPen, StickyNote, RotateCcw, History, Settings, Volume2, VolumeX } from 'lucide-react';

interface AuctionItem {
    player: Player;
    setName: string;
}

interface LogEntry {
    id: string;
    message: string;
    type: 'info' | 'bid' | 'sold' | 'unsold' | 'status';
    timestamp: string;
}

// Utility to shuffle players
const shuffle = (array: Player[]) => {
  return [...array].sort(() => Math.random() - 0.5);
};

// --- Audio Utility ---
const playSound = (type: 'bid' | 'sold' | 'unsold' | 'start' | 'once' | 'twice') => {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    
    try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
    
        const now = ctx.currentTime;
    
        if (type === 'bid') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.15);
        } else if (type === 'sold') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, now); 
            osc.frequency.setValueAtTime(659.25, now + 0.1);
            osc.frequency.setValueAtTime(783.99, now + 0.2);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.6);
            osc.start(now);
            osc.stop(now + 0.6);
        } else if (type === 'unsold') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.linearRampToValueAtTime(100, now + 0.5);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
        } else if (type === 'start') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.exponentialRampToValueAtTime(600, now + 0.2);
            gain.gain.setValueAtTime(0.02, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.3);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (type === 'once' || type === 'twice') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(400, now);
            gain.gain.setValueAtTime(0.02, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
        }
    } catch (e) {
        console.error("Audio Playback Error", e);
    }
}

// --- Team View Modal Component ---
// Defined outside App to prevent re-creation and flickering during re-renders
const TeamViewModal = ({ 
    teams, 
    onClose, 
    selectedId, 
    onSelect 
}: { 
    teams: Team[], 
    onClose: () => void, 
    selectedId: string | null, 
    onSelect: (id: string) => void 
}) => {
    return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-8 animate-fadeIn">
            <div className="bg-slate-900 w-full max-w-5xl h-[80vh] rounded-2xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
                <div className="flex justify-between items-center p-6 border-b border-slate-800">
                    <h2 className="text-3xl font-teko text-white">Franchise Overview</h2>
                    <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full"><X size={24} /></button>
                </div>
                <div className="flex-1 flex overflow-hidden">
                    {/* Team List */}
                    <div className="w-1/3 border-r border-slate-800 overflow-y-auto">
                        {teams.map(t => (
                            <div key={t.id} onClick={() => onSelect(t.id)} className={`p-4 border-b border-slate-800 cursor-pointer hover:bg-slate-800/50 transition-colors ${selectedId === t.id ? 'bg-slate-800 border-l-4 border-l-blue-500' : ''}`}>
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center space-x-3">
                                        <TeamLogo shortName={t.shortName} color1={t.primaryColor} color2={t.secondaryColor} size="sm" />
                                        <div className="font-bold text-white">{t.shortName}</div>
                                    </div>
                                    <div className="text-xs text-slate-400">{t.squad.length}/25</div>
                                </div>
                                <div className="text-green-400 font-mono text-sm mt-1 ml-11">₹{t.purse.toFixed(2)} Cr</div>
                            </div>
                        ))}
                    </div>
                    {/* Squad Details */}
                    <div className="flex-1 bg-slate-950 p-6 overflow-y-auto">
                        {selectedId ? (
                            <div>
                                <div className="flex items-center space-x-4 mb-6">
                                    <TeamLogo 
                                        shortName={teams.find(t=>t.id===selectedId)?.shortName!} 
                                        color1={teams.find(t=>t.id===selectedId)?.primaryColor!} 
                                        color2={teams.find(t=>t.id===selectedId)?.secondaryColor!} 
                                        size="lg" 
                                    />
                                    <div>
                                        <h3 className="text-2xl font-bold text-white">{teams.find(t=>t.id===selectedId)?.name}</h3>
                                        <div className="text-slate-400">Purse Remaining: <span className="text-green-400">₹{teams.find(t=>t.id===selectedId)?.purse.toFixed(2)} Cr</span></div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    {teams.find(t=>t.id===selectedId)?.squad.map(p => (
                                        <div key={p.id} className="bg-slate-900 p-2 rounded border border-slate-800 flex justify-between text-sm items-center">
                                            <div className="flex flex-col">
                                                <span className="font-bold text-slate-200">{p.name}</span>
                                                <span className="text-[10px] text-slate-500 uppercase">{p.role}</span>
                                            </div>
                                            <span className="text-green-500 font-mono">₹{(p.soldPrice || p.basePrice).toFixed(2)}</span>
                                        </div>
                                    ))}
                                    {teams.find(t=>t.id===selectedId)?.squad.length === 0 && (
                                        <div className="col-span-2 text-center text-slate-500 italic py-10">No players acquired yet.</div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex items-center justify-center text-slate-600">Select a team to view squad</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default function App() {
  // Game Persistence State
  const [currentYear, setCurrentYear] = useState(2026);
  const [phase, setPhase] = useState<GamePhase>(GamePhase.TEAM_SELECTION);
  const [teams, setTeams] = useState<Team[]>(TEAMS);
  const [userTeamId, setUserTeamId] = useState<string | null>(null);
  
  // Auction State
  const [auctionQueue, setAuctionQueue] = useState<AuctionItem[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [currentSet, setCurrentSet] = useState<string>('');
  const [currentBid, setCurrentBid] = useState<Bid | null>(null);
  const [auctionStatus, setAuctionStatus] = useState<'ACTIVE' | 'ONCE' | 'TWICE' | 'SOLD' | 'UNSOLD'>('ACTIVE');
  const [inactivityTimer, setInactivityTimer] = useState<number>(0);
  const [auctionHistory, setAuctionHistory] = useState<{player: Player, soldTo: string, price: number}[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [customBidAmount, setCustomBidAmount] = useState<string>('');
  const [isPaused, setIsPaused] = useState(false);
  const [auctioneerMessage, setAuctioneerMessage] = useState<string>("Welcome to the IPL 2026 Mega Auction! Let's begin.");
  const [personality, setPersonality] = useState<AuctioneerPersonality>('Professional');
  const [isMuted, setIsMuted] = useState(false);
  
  // New Features State
  const [bidHistory, setBidHistory] = useState<Bid[]>([]);
  const [hasUndone, setHasUndone] = useState(false);

  // Season / Match State
  const [schedule, setSchedule] = useState<{ id: string, teamA: string, teamB: string }[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [seasonStats, setSeasonStats] = useState<SeasonStats[]>([]);
  const [pointsTable, setPointsTable] = useState<PointsTableEntry[]>([]);
  const [lastMatchResult, setLastMatchResult] = useState<MatchResult | null>(null);
  const [simulating, setSimulating] = useState(false);

  // Retention State
  const [playersToRelease, setPlayersToRelease] = useState<Set<string>>(new Set());

  // UI State
  const [showTeamsModal, setShowTeamsModal] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [userNotes, setUserNotes] = useState(localStorage.getItem('ipl_notes') || '');
  const [selectedViewTeamId, setSelectedViewTeamId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [squadFilter, setSquadFilter] = useState<Role | 'ALL'>('ALL');

  const logsEndRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextPlayerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  // --- Helpers ---
  const userTeam = teams.find(t => t.id === userTeamId);

  // Save notes
  const handleSaveNotes = (val: string) => {
      setUserNotes(val);
      localStorage.setItem('ipl_notes', val);
  };

  // --- TTS Function ---
  const speakText = useCallback((text: string, force: boolean = false) => {
      if (isMuted) return;
      if (!window.speechSynthesis) return;

      // If forcing, cancel current speech
      if (force) {
          window.speechSynthesis.cancel();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      speechRef.current = utterance;

      // Select Voice (Prefer English)
      const voices = window.speechSynthesis.getVoices();
      // Try to find a distinct voice based on personality? For now, standard English
      const preferredVoice = voices.find(v => v.lang.includes('en-GB') || v.lang.includes('en-US'));
      if (preferredVoice) utterance.voice = preferredVoice;

      // Personality Adjustments
      if (personality === 'Excited') { utterance.rate = 1.2; utterance.pitch = 1.1; }
      else if (personality === 'Calm') { utterance.rate = 0.9; utterance.pitch = 0.9; }
      else if (personality === 'Aggressive') { utterance.rate = 1.3; utterance.pitch = 1.0; }
      else { utterance.rate = 1.05; utterance.pitch = 1.0; } // Professional

      window.speechSynthesis.speak(utterance);
  }, [personality, isMuted]);

  // Pre-load voices
  useEffect(() => {
      if (window.speechSynthesis) {
          window.speechSynthesis.getVoices();
      }
  }, []);


  // Auction Queue Generator
  const generateAuctionQueue = useCallback((currentTeams: Team[]) => {
    // CRITICAL FIX: Ensure we use the full database of PLAYERS, not just a subset
    const ownedPlayerIds = new Set<string>();
    currentTeams.forEach(t => t.squad.forEach(p => ownedPlayerIds.add(p.id)));

    // Use the global PLAYERS constant to ensure we get all players (base + generated)
    // minus the ones already in squads.
    const availablePlayers = PLAYERS.filter(p => !ownedPlayerIds.has(p.id));

    // 1. Marquee Set
    const marqueePlayers = availablePlayers.filter(p => p.rating >= 93);
    const marqueeIds = new Set(marqueePlayers.map(p => p.id));
    const marqueeSet = shuffle(marqueePlayers).map(p => ({ player: p, setName: "Marquee Players" }));

    // Remaining
    const remaining = availablePlayers.filter(p => !marqueeIds.has(p.id));

    // Role Sets
    const batters = shuffle(remaining.filter(p => p.role === Role.BATTER)).map(p => ({ player: p, setName: "Batters Set" }));
    const allRounders = shuffle(remaining.filter(p => p.role === Role.ALL_ROUNDER)).map(p => ({ player: p, setName: "All-Rounders Set" }));
    const keepers = shuffle(remaining.filter(p => p.role === Role.WICKET_KEEPER)).map(p => ({ player: p, setName: "Wicket Keepers Set" }));
    const pacers = shuffle(remaining.filter(p => p.role === Role.BOWLER_PACE)).map(p => ({ player: p, setName: "Fast Bowlers Set" }));
    const spinners = shuffle(remaining.filter(p => p.role === Role.BOWLER_SPIN)).map(p => ({ player: p, setName: "Spinners Set" }));

    return [...marqueeSet, ...batters, ...allRounders, ...keepers, ...pacers, ...spinners];
  }, []);

  // Clock
  useEffect(() => {
    const clockTimer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Save/Load Logic
  const saveGame = () => {
      if (!userTeamId) return;
      const data: SaveData = {
          year: currentYear,
          teams: teams,
          userTeamId: userTeamId,
          playerDatabase: PLAYERS
      };
      localStorage.setItem('ipl_save', JSON.stringify(data));
      alert("Game Saved Successfully!");
  };

  const loadGame = () => {
      const saved = localStorage.getItem('ipl_save');
      if (saved) {
          try {
              const data: SaveData = JSON.parse(saved);
              setTeams(data.teams);
              setUserTeamId(data.userTeamId);
              setCurrentYear(data.year);
              setPhase(GamePhase.SQUAD_SUMMARY); 
          } catch (e) {
              console.error("Save file corrupted");
          }
      } else {
          alert("No saved game found.");
      }
  };

  const handleSelectTeam = (teamId: string) => {
    setUserTeamId(teamId);
    setAuctionQueue(generateAuctionQueue(teams));
    setPhase(GamePhase.AUCTION);
    setLogs([]);
    addLog(`Auction ${currentYear} Started!`, 'info');
    speakText("Welcome to the Auction. Please take your seats.", true);
  };

  const addLog = (message: string, type: LogEntry['type']) => {
      const entry: LogEntry = {
          id: Math.random().toString(36).substr(2, 9),
          message,
          type,
          timestamp: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };
      setLogs(prev => [...prev, entry]);
  };

  const startNextPlayer = useCallback(() => {
    if (nextPlayerTimeoutRef.current) clearTimeout(nextPlayerTimeoutRef.current);

    if (auctionQueue.length === 0) {
      setPhase(GamePhase.SQUAD_SUMMARY);
      return;
    }
    const nextItem = auctionQueue[0];
    setAuctionQueue(prev => prev.slice(1));
    setCurrentPlayer(nextItem.player);
    setCurrentSet(nextItem.setName);
    
    // Reset AI Message & Trigger New Intro
    setAuctioneerMessage(`Up next: ${nextItem.player.name}...`);
    getAuctioneerMessage(nextItem.player, 'INTRO', undefined, personality).then(msg => {
        if(msg) {
             setAuctioneerMessage(msg);
             speakText(msg, true); // Speak Intro
        } else {
            speakText(`Up next, ${nextItem.player.name}, Base Price ${nextItem.player.basePrice} Crores.`);
        }
    });

    setCurrentBid(null);
    setBidHistory([]); // Reset History
    setHasUndone(false); // Reset Undo
    setAuctionStatus('ACTIVE');
    setInactivityTimer(0);
    setCustomBidAmount('');
    setIsPaused(false);
    
    playSound('start');
    addLog(`Next: ${nextItem.player.name} (${nextItem.setName}) - ₹${nextItem.player.basePrice}Cr`, 'info');
  }, [auctionQueue, personality, speakText]);

  useEffect(() => {
    if (phase === GamePhase.AUCTION && !currentPlayer) {
      startNextPlayer();
    }
  }, [phase, currentPlayer, startNextPlayer]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // --- Auction Logic ---

  const getIncrement = (currentPrice: number, rating: number) => {
    // Dynamic increments based on price and star power
    if (currentPrice < 1.0) return 0.05; // 5 Lakhs
    if (currentPrice < 2.0) return 0.10; // 10 Lakhs
    if (currentPrice < 5.0) return 0.20; // 20 Lakhs
    if (currentPrice < 10.0) return 0.25; // 25 Lakhs
    
    // Higher stakes for expensive players
    if (currentPrice >= 10.0) {
        if (rating >= 95) return 0.50; // 50L jumps for superstars
        return 0.25;
    }
    return 0.20;
  };

  const placeBid = (teamId: string, amount?: number) => {
    if (!currentPlayer || auctionStatus === 'SOLD' || auctionStatus === 'UNSOLD' || isPaused) return;

    const team = teams.find(t => t.id === teamId);
    if (!team) return;

    if (team.squad.length >= MAX_SQUAD_SIZE) {
        if (teamId === userTeamId) alert("Squad Full (Max 25)!");
        return;
    }
    
    const isOverseas = currentPlayer.country !== Country.IND;
    if (isOverseas && team.overseasCount >= MAX_OVERSEAS) {
         if (teamId === userTeamId) alert("Foreign Player Limit Reached (Max 8)!");
         return;
    }
    
    let bidAmount = amount;
    const currentPrice = currentBid ? currentBid.amount : currentPlayer.basePrice;
    
    if (!bidAmount) {
        if (!currentBid) {
            bidAmount = currentPrice;
        } else {
            const inc = getIncrement(currentPrice, currentPlayer.rating);
            bidAmount = parseFloat((currentPrice + inc).toFixed(2));
        }
    }

    // Validation
    if (currentBid && bidAmount <= currentBid.amount) return;
    if (team.purse < bidAmount) return;

    const newBid = { teamId, amount: bidAmount! };
    setCurrentBid(newBid);
    setBidHistory(prev => [newBid, ...prev]); // Add to history (newest first)
    setAuctionStatus('ACTIVE');
    setInactivityTimer(0);
    setCustomBidAmount('');
    playSound('bid');
    
    const bidText = `${team.shortName} bids ${bidAmount!.toFixed(2)} Crores`;
    speakText(bidText, true); // Force interrupt to announce new bid
    
    addLog(`${team.shortName} bids ₹${bidAmount!.toFixed(2)} Cr`, 'bid');
  };

  const undoLastBid = () => {
    if (!currentBid || currentBid.teamId !== userTeamId) return;
    if (hasUndone) { alert("You can only undo a bid once per player."); return; }
    if (auctionStatus !== 'ACTIVE') { alert("Too late to withdraw bid!"); return; }

    // Find the previous bid
    // bidHistory[0] is current user bid. bidHistory[1] is the previous one.
    const previousBid = bidHistory.length > 1 ? bidHistory[1] : null;
    
    setCurrentBid(previousBid);
    setBidHistory(prev => prev.slice(1)); // Remove the top bid
    setHasUndone(true);
    setInactivityTimer(0);
    addLog(`${userTeam?.shortName} retracted their bid.`, 'info');
    speakText("Bid Retracted. We are back to the previous bid.", true);
  };

  // Timer Effect
  useEffect(() => {
    if (!currentPlayer || phase !== GamePhase.AUCTION || isPaused || auctionStatus === 'SOLD' || auctionStatus === 'UNSOLD') return;

    intervalRef.current = setInterval(() => {
      setInactivityTimer(prev => prev + 1);
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [currentPlayer, phase, isPaused, auctionStatus]);

  // Status Change Effect
  useEffect(() => {
      if (auctionStatus === 'SOLD' || auctionStatus === 'UNSOLD') return;

      if (inactivityTimer === 5 && currentBid) {
          setAuctionStatus('ONCE');
          playSound('once');
          addLog(`Going ONCE...`, 'status');
          speakText("Going Once!");
      }
      if (inactivityTimer === 9) {
           if (currentBid) {
              setAuctionStatus('TWICE');
              playSound('twice');
              addLog(`Going TWICE...`, 'status');
              speakText("Going Twice!");
           } else {
               // Faster warning for unsold
               setAuctionStatus('ONCE');
               addLog(`Going ONCE...`, 'status');
               speakText("Any bids? Going Once.");
           }
      }
      if (inactivityTimer === 13) {
          if (currentBid) handleSold(currentBid);
          else setAuctionStatus('TWICE');
      }
      if (inactivityTimer === 16 && !currentBid) handleSold(null);
  }, [inactivityTimer, currentBid, auctionStatus, currentPlayer, speakText]);

  // Finalize Sale
  const handleSold = (finalBid: Bid | null) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    
    if (finalBid && currentPlayer) {
      setAuctionStatus('SOLD');
      playSound('sold');
      
      const winningTeam = teams.find(t=>t.id===finalBid.teamId);
      const soldText = `${currentPlayer.name} Sold to ${winningTeam?.name} for ${finalBid.amount} Crores.`;
      
      getAuctioneerMessage(currentPlayer, 'SOLD', { price: finalBid.amount, team: winningTeam?.name }, personality).then(msg => {
          if(msg) {
              setAuctioneerMessage(msg);
              speakText(msg, true);
          } else {
              speakText(soldText, true);
          }
      });

      setTeams(prevTeams => prevTeams.map(t => {
        if (t.id === finalBid.teamId) {
          const isOverseas = currentPlayer.country !== Country.IND;
          return {
            ...t,
            purse: parseFloat((t.purse - finalBid.amount).toFixed(2)),
            squad: [...t.squad, { ...currentPlayer, soldPrice: finalBid.amount }],
            overseasCount: isOverseas ? t.overseasCount + 1 : t.overseasCount
          };
        }
        return t;
      }));
      
      addLog(`${currentPlayer.name} SOLD to ${winningTeam?.shortName} for ₹${finalBid.amount} Cr`, 'sold');
      setAuctionHistory(prev => [...prev, { player: currentPlayer, soldTo: finalBid.teamId, price: finalBid.amount }]);
    } else {
      setAuctionStatus('UNSOLD');
      playSound('unsold');
      addLog(`UNSOLD! ${currentPlayer?.name}`, 'unsold');
      const unsoldText = `${currentPlayer?.name} is Unsold.`;
      
      getAuctioneerMessage(currentPlayer!, 'UNSOLD', undefined, personality).then(msg => {
          if(msg) {
              setAuctioneerMessage(msg);
              speakText(msg, true);
          } else {
              speakText(unsoldText, true);
          }
      });
    }

    if (nextPlayerTimeoutRef.current) clearTimeout(nextPlayerTimeoutRef.current);
    nextPlayerTimeoutRef.current = setTimeout(() => {
      startNextPlayer();
    }, 5500); // Slightly increased delay to read/hear the sold message
  };

  // --- Bot AI Logic Helpers ---
  const getBotValuation = (team: Team, player: Player) => {
      const remainingSlots = MAX_SQUAD_SIZE - team.squad.length;
      if (remainingSlots <= 0) return 0;
      if (team.purse < player.basePrice) return 0;

      const budgetPerSlot = team.purse / remainingSlots;
      
      // 1. REALISTIC MARKET VALUE CALCULATION (TIERED)
      // Adjusted: Lowered max prices to prevent every player hitting 20-30Cr.
      // Top stars: ~15-24Cr. Good players: ~6-12Cr. Average: ~2-5Cr.
      let marketValue = 0;
      if (player.rating >= 96) marketValue = 16.0 + (Math.random() * 6); // 16-22 Cr (Elite)
      else if (player.rating >= 93) marketValue = 10.5 + (Math.random() * 5.5); // 10.5-16 Cr (Marquee)
      else if (player.rating >= 90) marketValue = 6.5 + (Math.random() * 3.5);  // 6.5-10 Cr (Star)
      else if (player.rating >= 85) marketValue = 3.0 + (Math.random() * 2.5); // 3-5.5 Cr (Core)
      else if (player.rating >= 80) marketValue = 1.0 + (Math.random() * 2.0); // 1-3 Cr (Good)
      else marketValue = player.basePrice + (Math.random() * 0.8); // Base - 1.5 Cr (Squad)

      // 2. SQUAD COMPOSITION & ROLE NEEDS
      const roleCount = team.squad.filter(p => p.role === player.role).length;
      const overseasCount = team.squad.filter(p => p.country !== Country.IND).length;
      
      let needMultiplier = 1.0;

      // Define ideal squad composition
      const IDEAL = {
          [Role.BATTER]: 7,
          [Role.BOWLER_PACE]: 6,
          [Role.BOWLER_SPIN]: 4,
          [Role.WICKET_KEEPER]: 3,
          [Role.ALL_ROUNDER]: 5
      };

      const has = roleCount;
      const want = IDEAL[player.role] || 4;

      // Desperation Phase: If we have very few of a role, bid higher
      if (has === 0) needMultiplier = 1.35; // Must buy (reduced from 1.6)
      else if (has === 1 && want > 3) needMultiplier = 1.2; // Need more
      else if (has >= want) needMultiplier = 0.5; // Have enough, only buy if cheap
      else if (has > want + 1) needMultiplier = 0.1; // Stop buying

      // Overseas Cap Logic
      if (player.country !== Country.IND) {
          if (overseasCount >= MAX_OVERSEAS) return 0; // Can't buy
          if (overseasCount >= MAX_OVERSEAS - 2) needMultiplier *= 0.8; // Slow down
      }

      // 3. BUDGET AWARENESS
      // If we are poor, don't blow budget on one player unless they are a match winner
      const isStar = player.rating >= 92;
      
      let finalValuation = marketValue * needMultiplier;

      // Budget Constaint
      const maxAffordable = isStar 
          ? Math.min(team.purse * 0.6, budgetPerSlot * 12) 
          : Math.min(team.purse * 0.30, budgetPerSlot * 4);

      if (finalValuation > maxAffordable) {
          finalValuation = maxAffordable;
      }

      // Absolute Caps per tier to prevent absurdity
      // Caps reduced to ensure realism
      if (player.rating < 85 && finalValuation > 7.0) finalValuation = 7.0;
      if (player.rating < 90 && finalValuation > 14.0) finalValuation = 14.0;
      if (finalValuation > 26.0) finalValuation = 26.0; // Hard cap dropped from 30

      // Random Jitter (+/- 10%)
      finalValuation = finalValuation * (0.9 + Math.random() * 0.2);

      return finalValuation;
  }

  // --- Bot Logic for Ticker ---
  useEffect(() => {
    if (!currentPlayer || phase !== GamePhase.AUCTION || isPaused || auctionStatus === 'SOLD' || auctionStatus === 'UNSOLD') return;
    
    const currentPrice = currentBid?.amount || currentPlayer.basePrice;

    // Determine speed based on auction stage and personality
    let baseDelay = 1000;
    if (personality === 'Excited' || personality === 'Aggressive') baseDelay = 800;
    if (personality === 'Calm') baseDelay = 1500;

    let delay = baseDelay + Math.random() * 1000;
    
    const botTick = setTimeout(() => {
      const validBots = teams.filter(t => 
        t.id !== userTeamId && 
        t.id !== currentBid?.teamId && 
        t.squad.length < MAX_SQUAD_SIZE &&
        t.purse >= (currentBid ? (currentPrice + getIncrement(currentPrice, currentPlayer.rating)) : currentPlayer.basePrice)
      );

      if (validBots.length === 0) return;

      const potentialBidder = validBots[Math.floor(Math.random() * validBots.length)];
      const maxBid = getBotValuation(potentialBidder, currentPlayer);
      const inc = getIncrement(currentPrice, currentPlayer.rating);
      const nextBid = currentBid ? parseFloat((currentPrice + inc).toFixed(2)) : currentPlayer.basePrice;

      if (nextBid <= maxBid) {
        // Probability decrease logic
        const ratio = nextBid / maxBid;
        let probability = 1.0; 
        
        // As we get closer to maxBid, probability drops and hesitation increases
        if (ratio > 0.6) { probability = 0.8; }
        if (ratio > 0.85) { probability = 0.4; }
        if (ratio > 0.95) { probability = 0.15; }

        // If star player, maintain interest longer to simulate bidding wars
        if (currentPlayer.rating >= 94 && ratio < 0.95) probability += 0.3;
        
        // Adjust probability based on how many bidders are left (simplified)
        // ...

        if (Math.random() < probability) {
             placeBid(potentialBidder.id, nextBid);
        }
      }
    }, delay);

    return () => clearTimeout(botTick);
  }, [currentBid, currentPlayer, auctionStatus, phase, teams, isPaused, personality]);

  // --- Skip / Fast Forward Logic ---
  const handleSkip = () => {
      if (auctionStatus === 'SOLD' || auctionStatus === 'UNSOLD') {
          if (nextPlayerTimeoutRef.current) clearTimeout(nextPlayerTimeoutRef.current);
          startNextPlayer();
      } else {
          quickResolveAuction();
      }
  };

  const quickResolveAuction = () => {
      if (!currentPlayer) return;
      if (intervalRef.current) clearInterval(intervalRef.current);

      let activeBid = currentBid;
      
      // Calculate max valuations for all bots once
      const botValuations = teams
        .filter(t => t.id !== userTeamId)
        .map(t => ({ id: t.id, maxBid: getBotValuation(t, currentPlayer!) }));

      let isAuctionActive = true;
      let lastBidderId = activeBid?.teamId;

      while (isAuctionActive) {
          isAuctionActive = false;
          
          const currentAmount = activeBid ? activeBid.amount : currentPlayer.basePrice;
          const inc = getIncrement(currentAmount, currentPlayer.rating);
          let nextBidAmount = activeBid 
            ? parseFloat((currentAmount + inc).toFixed(2))
            : currentPlayer.basePrice;

          const potentialBidders = botValuations.filter(b => 
             b.id !== lastBidderId && 
             b.maxBid >= nextBidAmount &&
             teams.find(t => t.id === b.id)!.purse >= nextBidAmount &&
             teams.find(t => t.id === b.id)!.squad.length < MAX_SQUAD_SIZE &&
             // Ensure bots respect overseas limit during quick resolve
             (currentPlayer!.country === Country.IND || teams.find(t => t.id === b.id)!.overseasCount < MAX_OVERSEAS)
          );

          if (potentialBidders.length > 0) {
              const winner = potentialBidders[Math.floor(Math.random() * potentialBidders.length)];
              activeBid = { teamId: winner.id, amount: nextBidAmount };
              lastBidderId = winner.id;
              isAuctionActive = true;
          }
      }
      
      if (activeBid) {
          setCurrentBid(activeBid); 
          handleSold(activeBid);
      } else {
          handleSold(null);
      }
  };

  // --- Season Logic ---
  const startSeason = () => {
      // STRICT CHECK: User must have minimum required players
      if (userTeam!.squad.length < MIN_SQUAD_SIZE) {
          alert(`Requirement not met: You must have at least ${MIN_SQUAD_SIZE} players in your squad to start the season! You currently have ${userTeam!.squad.length}.`);
          return;
      }
      const matchSchedule = generateSchedule(teams);
      setSchedule(matchSchedule);
      setCurrentMatchIndex(0);
      setSeasonStats([]);
      setPointsTable(teams.map(t => ({ teamId: t.id, played: 0, won: 0, lost: 0, tied: 0, points: 0, nrr: 0 })));
      setPhase(GamePhase.SEASON_HUB);
  };

  const playNextMatch = () => {
      if (currentMatchIndex >= schedule.length) return;
      const fixture = schedule[currentMatchIndex];
      const result = simulateMatch(teams.find(t => t.id === fixture.teamA)!, teams.find(t => t.id === fixture.teamB)!);
      setLastMatchResult(result);
      updateSeasonData(result);
      setCurrentMatchIndex(prev => prev + 1);
      setPhase(GamePhase.MATCH_SCORECARD);
  };

  const simEntireSeason = () => {
      setSimulating(true);
      setTimeout(() => {
          let currentIndex = currentMatchIndex;
          let tempPoints = [...pointsTable];
          let tempStats = [...seasonStats];

          const processMatch = (res: MatchResult) => {
               const updateRow = (id: string, isWinner: boolean, score: number, oppScore: number) => {
                  let row = tempPoints.find(r => r.teamId === id);
                  if(!row) return;
                  row.played++;
                  if(isWinner) { row.won++; row.points += 2; }
                  else { row.lost++; }
                  row.nrr += ((score - oppScore) / 20 * 0.05); // Simplified NRR calc
               };
               updateRow(res.teamAId, res.winnerId === res.teamAId, res.scoreA, res.scoreB);
               updateRow(res.teamBId, res.winnerId === res.teamBId, res.scoreB, res.scoreA);

               res.playerPerformances.forEach(perf => {
                  let stat = tempStats.find(s => s.playerId === perf.playerId);
                  if (!stat) {
                      stat = { playerId: perf.playerId, runs: 0, wickets: 0, ballsFaced: 0, oversBowled: 0, runsConceded: 0, matches: 0, fifties: 0, hundreds: 0, fourWickets: 0 };
                      tempStats.push(stat);
                  }
                  stat.matches++; stat.runs += perf.runs; stat.ballsFaced += perf.balls;
                  stat.wickets += perf.wickets; stat.runsConceded += perf.runsConceded;
                  if (perf.runs >= 50) stat.fifties++; if (perf.runs >= 100) stat.hundreds++; if (perf.wickets >= 4) stat.fourWickets++;
               });
          };

          while(currentIndex < schedule.length) {
              const fixture = schedule[currentIndex];
              processMatch(simulateMatch(teams.find(t => t.id === fixture.teamA)!, teams.find(t => t.id === fixture.teamB)!));
              currentIndex++;
          }
          
          tempPoints.sort((a,b) => b.points - a.points || b.nrr - a.nrr);
          setPointsTable(tempPoints); 
          setSeasonStats(tempStats);
          setCurrentMatchIndex(schedule.length); 
          setPhase(GamePhase.SEASON_END); 
          setSimulating(false);
      }, 100);
  };

  const updateSeasonData = (result: MatchResult) => {
      setPointsTable(prev => {
          const newTable = prev.map(r => ({...r}));
          const updateRow = (id: string, isWinner: boolean, score: number, oppScore: number) => {
              const row = newTable.find(r => r.teamId === id);
              if(row) {
                  row.played++;
                  if(isWinner) { row.won++; row.points += 2; } else { row.lost++; }
                  row.nrr += ((score - oppScore) / 20 * 0.05);
              }
          };
          updateRow(result.teamAId, result.winnerId === result.teamAId, result.scoreA, result.scoreB);
          updateRow(result.teamBId, result.winnerId === result.teamBId, result.scoreB, result.scoreA);
          return newTable.sort((a,b) => b.points - a.points || b.nrr - a.nrr);
      });

      setSeasonStats(prev => {
          const newStats = [...prev];
          result.playerPerformances.forEach(perf => {
              let stat = newStats.find(s => s.playerId === perf.playerId);
              if (!stat) {
                  stat = { playerId: perf.playerId, runs: 0, wickets: 0, ballsFaced: 0, oversBowled: 0, runsConceded: 0, matches: 0, fifties: 0, hundreds: 0, fourWickets: 0 };
                  newStats.push(stat);
              }
              stat.matches++; stat.runs += perf.runs; stat.ballsFaced += perf.balls;
              stat.wickets += perf.wickets; stat.runsConceded += perf.runsConceded;
              if (perf.runs >= 50) stat.fifties++; if (perf.runs >= 100) stat.hundreds++; if (perf.wickets >= 4) stat.fourWickets++;
          });
          return newStats;
      });
  };

  const startNextSeason = () => { setPhase(GamePhase.RETENTION); };

  const handleRetentionComplete = () => {
      const isMegaAuction = (currentYear + 1) % 3 === 0;
      const nextYear = currentYear + 1;

      const updatedTeams = teams.map(t => {
          if (t.id === userTeamId) {
              const kept = t.squad.filter(p => !playersToRelease.has(p.id));
              let refund = 0;
              t.squad.forEach(p => { if (playersToRelease.has(p.id)) refund += (p.soldPrice || p.basePrice); });
              return { ...t, squad: kept, purse: t.purse + refund, overseasCount: kept.filter(p => p.country !== Country.IND).length };
          } else {
              // Bot Logic: Retain Best Players
              // Sort by rating desc
              const sortedSquad = [...t.squad].sort((a, b) => b.rating - a.rating);
              let retentions: Player[] = [];
              let osCount = 0;
              const limit = isMegaAuction ? 4 : 18;

              for (const p of sortedSquad) {
                  if (retentions.length >= limit) break;
                  
                  if (p.country !== Country.IND) {
                      if (osCount < (isMegaAuction ? 2 : 8)) {
                          retentions.push(p);
                          osCount++;
                      }
                  } else {
                      retentions.push(p);
                  }
              }

              let refund = 0;
              t.squad.forEach(p => { if (!retentions.find(r => r.id === p.id)) refund += (p.soldPrice || p.basePrice); });
              return { ...t, squad: retentions, purse: t.purse + refund, overseasCount: osCount };
          }
      });

      setTeams(updatedTeams);
      setCurrentYear(nextYear);
      // Ensure the auction queue is generated using the updated teams AND the full player database
      setAuctionQueue(generateAuctionQueue(updatedTeams));
      setPlayersToRelease(new Set());
      setPhase(GamePhase.AUCTION);
      addLog(`Welcome to ${isMegaAuction ? 'MEGA' : 'MINI'} AUCTION ${nextYear}`, 'info');
  };

  // --- Render Components ---

  // Animation Class Helper for Bubble
  const getBubbleAnimationClass = () => {
      if (auctionStatus === 'ONCE') return 'border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.5)] animate-pulse';
      if (auctionStatus === 'TWICE') return 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] animate-pulse';
      if (auctionStatus === 'SOLD') return 'border-green-500 bg-green-900/40 shadow-[0_0_25px_rgba(34,197,94,0.6)] scale-105 transition-all';
      if (auctionStatus === 'UNSOLD') return 'border-slate-500 bg-slate-800/80 grayscale';
      return 'border-white/20';
  };

  if (phase === GamePhase.TEAM_SELECTION) {
    return (
      <div className="min-h-screen p-8 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 overflow-y-auto relative">
        {showTeamsModal && <TeamViewModal teams={teams} onClose={() => setShowTeamsModal(false)} selectedId={selectedViewTeamId} onSelect={setSelectedViewTeamId} />}
        <div className="max-w-7xl mx-auto">
          <header className="text-center mb-10">
            <h1 className="text-7xl font-teko font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-white to-yellow-400 mb-4 drop-shadow-lg">
              IPL MEGA AUCTION 2026
            </h1>
            <p className="text-blue-200 text-xl font-light mb-6">Select your franchise to begin your career</p>
            <div className="flex justify-center space-x-4">
                <button onClick={loadGame} className="bg-slate-800 hover:bg-slate-700 text-white px-6 py-2 rounded-full border border-slate-600 font-bold uppercase text-sm tracking-wider transition-all">
                    Load Saved Career
                </button>
                <button onClick={() => setShowTeamsModal(true)} className="bg-slate-800 hover:bg-slate-700 text-white px-6 py-2 rounded-full border border-slate-600 font-bold uppercase text-sm tracking-wider transition-all flex items-center space-x-2">
                    <Eye size={16} /> <span>View Teams</span>
                </button>
            </div>
          </header>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 mb-10">
            {teams.map(team => (
              <button key={team.id} onClick={() => handleSelectTeam(team.id)} className="group relative h-64 rounded-3xl overflow-hidden shadow-2xl transition-all duration-300 hover:scale-105 hover:-translate-y-2 hover:shadow-yellow-500/20">
                <div className="absolute inset-0 transition-opacity duration-300 opacity-90 group-hover:opacity-100" style={{ background: `linear-gradient(135deg, ${team.primaryColor}, ${team.secondaryColor})` }}></div>
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-30 mix-blend-overlay"></div>
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 relative z-10">
                    <div className="mb-4 transform group-hover:scale-110 transition-transform duration-300">
                        <TeamLogo shortName={team.shortName} color1={team.primaryColor} color2={team.secondaryColor} size="lg" />
                    </div>
                    <div className="text-center">
                         <h3 className="text-white font-bold text-lg uppercase tracking-wider mb-1 drop-shadow-md">{team.name}</h3>
                         <div className="text-white/70 text-xs font-mono">Purse: ₹{team.purse}Cr</div>
                    </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (phase === GamePhase.SQUAD_SUMMARY) {
     const isSquadValid = userTeam!.squad.length >= MIN_SQUAD_SIZE;
     return (
        <div className="min-h-screen bg-slate-900 p-8 text-slate-200 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-5xl font-teko text-white">Auction Complete</h1>
                    <div className="flex space-x-4">
                        <button onClick={saveGame} className="flex items-center space-x-2 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg"><Save size={18} /> <span>Save Game</span></button>
                        <button onClick={startSeason} className={`flex items-center space-x-2 text-white px-6 py-2 rounded-lg font-bold uppercase shadow-lg transition-colors ${isSquadValid ? 'bg-green-600 hover:bg-green-500' : 'bg-slate-600 cursor-not-allowed opacity-50'}`}><PlayCircle size={20} /> <span>Start Season</span></button>
                    </div>
                </div>
                
                <div className="bg-slate-800 rounded-xl p-8 shadow-2xl border border-slate-700 mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center space-x-4">
                             <TeamLogo shortName={userTeam!.shortName} color1={userTeam!.primaryColor} color2={userTeam!.secondaryColor} size="lg" />
                             <div><h2 className="text-2xl font-bold text-white">{userTeam!.name}</h2><p className="text-slate-400">Remaining Purse: ₹{userTeam!.purse.toFixed(2)} Cr</p></div>
                        </div>
                        <div className="text-right">
                            <div className="text-sm text-slate-400">Total Players</div>
                            <div className={`text-3xl font-bold ${isSquadValid ? 'text-white' : 'text-red-500'}`}>{userTeam!.squad.length} <span className="text-sm font-normal text-slate-500">/ {MIN_SQUAD_SIZE} Min</span></div>
                            {!isSquadValid && <div className="text-xs text-red-400 font-bold mt-1">You need {MIN_SQUAD_SIZE - userTeam!.squad.length} more players</div>}
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {userTeam!.squad.map(p => (
                            <div key={p.id} className="flex items-center bg-slate-900 p-3 rounded-lg border border-slate-700">
                                <div className="flex-1"><div className="font-bold text-slate-200">{p.name}</div><div className="text-xs text-slate-500">{p.role}</div></div>
                                <div className="font-mono text-green-400 font-bold">₹{(p.soldPrice || p.basePrice).toFixed(2)} Cr</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
  }

  if (phase === GamePhase.RETENTION) {
      const isMega = (currentYear + 1) % 3 === 0;
      const myTeam = teams.find(t => t.id === userTeamId)!;
      const keptCount = myTeam.squad.length - playersToRelease.size;
      const refundAmount = myTeam.squad.reduce((sum, p) => playersToRelease.has(p.id) ? sum + (p.soldPrice || p.basePrice) : sum, 0);

      return (
          <div className="min-h-screen bg-slate-900 p-8 text-white">
              <div className="max-w-6xl mx-auto">
                  <h1 className="text-4xl font-teko mb-2">Pre-Auction Retention: {currentYear + 1}</h1>
                  <div className={`p-4 rounded-xl mb-6 border ${isMega ? 'bg-red-900/20 border-red-500/50' : 'bg-blue-900/20 border-blue-500/50'}`}>
                      <div className="flex items-center space-x-2 mb-1">
                          {isMega ? <AlertTriangle className="text-red-500" /> : <Shield className="text-blue-500" />}
                          <span className={`font-bold uppercase tracking-widest text-sm ${isMega ? 'text-red-400' : 'text-blue-300'}`}>{isMega ? "MEGA AUCTION RULES ACTIVE" : "MINI AUCTION RULES ACTIVE"}</span>
                      </div>
                      <p className="text-slate-300 text-sm ml-8">{isMega ? "Strict Limit: Max 4 Retentions." : "Release players to free budget."}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                      <div className="bg-slate-800 p-4 rounded-xl border border-slate-700"><div className="text-slate-400 text-xs uppercase mb-1">Current Purse</div><div className="text-xl font-mono text-white">₹{myTeam.purse.toFixed(2)} Cr</div></div>
                      <div className="bg-slate-800 p-4 rounded-xl border border-slate-700"><div className="text-slate-400 text-xs uppercase mb-1">Refund Amount</div><div className="text-xl font-mono text-green-400">+ ₹{refundAmount.toFixed(2)} Cr</div></div>
                      <div className="bg-gradient-to-r from-slate-800 to-green-900/30 p-4 rounded-xl border border-green-500/30"><div className="text-green-300 text-xs uppercase mb-1 font-bold">Total Auction Budget</div><div className="text-2xl font-mono text-white font-bold">₹{(myTeam.purse + refundAmount).toFixed(2)} Cr</div></div>
                      <div className="bg-slate-800 p-4 rounded-xl border border-slate-700"><div className="text-slate-400 text-xs uppercase mb-1">Squad Retained</div><div className={`text-2xl font-bold ${isMega && keptCount > 4 ? 'text-red-500' : 'text-white'}`}>{keptCount} / {MAX_SQUAD_SIZE}</div></div>
                  </div>

                  <div className="flex justify-end mb-6">
                      <button onClick={handleRetentionComplete} disabled={isMega && keptCount > 4} className="bg-green-600 hover:bg-green-500 disabled:bg-slate-700 disabled:opacity-50 px-8 py-3 rounded-xl font-bold uppercase transition-all shadow-lg flex items-center space-x-2"><span>Confirm & Enter Auction</span><ArrowRight size={20} /></button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      {myTeam.squad.map(p => {
                          const isReleased = playersToRelease.has(p.id);
                          return (
                              <div key={p.id} onClick={() => { const newSet = new Set(playersToRelease); if(newSet.has(p.id)) newSet.delete(p.id); else newSet.add(p.id); setPlayersToRelease(newSet); }} className={`cursor-pointer p-4 rounded-xl border transition-all relative group overflow-hidden ${isReleased ? 'bg-red-900/10 border-red-500/30 opacity-75' : 'bg-slate-800 border-slate-700 hover:border-blue-500'}`}>
                                  <div className="flex justify-between items-start relative z-10"><div><div className="font-bold text-lg text-white">{p.name}</div><div className="text-xs text-slate-400">{p.role}</div></div><div className="font-mono text-green-400 font-bold">₹{(p.soldPrice || p.basePrice).toFixed(2)}</div></div>
                                  {isReleased && <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px] z-20"><div className="bg-red-600 text-white px-3 py-1 rounded-full text-xs font-bold uppercase flex items-center"><Trash2 size={12} className="mr-1" /> Released</div></div>}
                              </div>
                          );
                      })}
                  </div>
              </div>
          </div>
      );
  }

  // --- AUCTION PHASE RENDER ---
  if (phase === GamePhase.AUCTION && userTeam && currentPlayer) {
    const minIncrement = getIncrement(currentBid?.amount || currentPlayer.basePrice, currentPlayer.rating);
    const minNextBid = currentBid 
        ? parseFloat((currentBid.amount + minIncrement).toFixed(2))
        : currentPlayer.basePrice;
    
    // Check constraints
    const isFull = userTeam.squad.length >= MAX_SQUAD_SIZE;
    const isOverseas = currentPlayer.country !== Country.IND;
    const isOverseasFull = isOverseas && userTeam.overseasCount >= MAX_OVERSEAS;
    const canAfford = userTeam.purse >= minNextBid;
    const canUndo = currentBid?.teamId === userTeamId && auctionStatus === 'ACTIVE' && !hasUndone;

    const canBid = auctionStatus !== 'SOLD' && auctionStatus !== 'UNSOLD' && !isPaused && canAfford && !isFull && !isOverseasFull;
    
    const filteredSquad = userTeam.squad.filter(p => squadFilter === 'ALL' || p.role === squadFilter);
    const handleManualBid = () => { const amount = parseFloat(customBidAmount); if (!isNaN(amount) && amount >= minNextBid) placeBid(userTeamId, amount); };
    const isJumpBid = customBidAmount && parseFloat(customBidAmount) > minNextBid;

    return (
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-950 font-sans text-slate-200">
        {/* Header */}
        <div className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 z-30 shadow-lg">
            <div className="flex items-center space-x-6">
                 <div className="font-teko text-2xl text-yellow-400 tracking-wider">IPL {currentYear} MEGA AUCTION</div>
                 <div className="flex items-center space-x-2 text-slate-400 bg-slate-800 px-3 py-1 rounded-md border border-slate-700">
                     <Clock size={16} className="text-blue-400" />
                     <span className="font-mono text-sm font-bold">{currentTime.toLocaleDateString()}</span>
                     <span className="font-mono text-sm border-l border-slate-600 pl-2 text-blue-300">{currentTime.toLocaleTimeString()}</span>
                 </div>
            </div>
            <div className="flex space-x-3 items-center">
                 {/* Personality Selector */}
                 <div className="relative group mr-2">
                    <button className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full border border-slate-700 text-slate-300 transition-colors flex items-center space-x-2 pr-4">
                        <Settings size={18} />
                        <span className="text-xs font-bold uppercase">{personality}</span>
                    </button>
                    <div className="absolute right-0 top-full mt-2 w-40 bg-slate-800 border border-slate-700 rounded-xl shadow-xl overflow-hidden hidden group-hover:block">
                        {['Professional', 'Excited', 'Calm', 'Aggressive'].map((p) => (
                            <button 
                                key={p} 
                                onClick={() => setPersonality(p as AuctioneerPersonality)}
                                className={`w-full text-left px-4 py-2 text-xs font-bold uppercase hover:bg-slate-700 ${personality === p ? 'text-blue-400 bg-slate-700/50' : 'text-slate-400'}`}
                            >
                                {p}
                            </button>
                        ))}
                    </div>
                 </div>

                 <button onClick={() => setIsMuted(!isMuted)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full border border-slate-700 text-slate-300 transition-colors" title={isMuted ? "Unmute Voice" : "Mute Voice"}>{isMuted ? <VolumeX size={20}/> : <Volume2 size={20}/>}</button>
                 <button onClick={() => setShowNotes(true)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full border border-slate-700 text-slate-300 transition-colors" title="My Notes"><NotebookPen size={20}/></button>
                 <button onClick={() => setShowTeamsModal(true)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full border border-slate-700 text-slate-300 transition-colors" title="View Other Teams"><Eye size={20}/></button>
                 <button onClick={() => setIsPaused(!isPaused)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full border border-slate-700 text-slate-300 transition-colors">{isPaused ? <Play size={20} className="text-green-400"/> : <Pause size={20} className="text-yellow-400"/>}</button>
                 <button onClick={handleSkip} className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-full border border-slate-700 text-white font-bold text-xs uppercase flex items-center space-x-2 transition-colors">
                     <FastForward size={16} /> <span>Skip</span>
                 </button>
            </div>
        </div>
        
        {/* AI Auctioneer Commentary Bubble */}
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-40 w-full max-w-2xl pointer-events-none">
            <div className={`backdrop-blur-md border p-4 rounded-xl shadow-2xl flex items-start gap-4 mx-4 transition-all duration-300 ${getBubbleAnimationClass()} bg-white/10`}>
                <div className="p-2 bg-blue-600 rounded-full shadow-lg shrink-0">
                    <Mic className="text-white w-5 h-5" />
                </div>
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-blue-300 mb-1">AI Auctioneer ({personality})</div>
                    <p className="text-white text-base md:text-lg font-medium leading-tight drop-shadow-md">"{auctioneerMessage}"</p>
                </div>
            </div>
        </div>

        {/* Teams Modal Overlay (Available in Auction too) */}
        {showTeamsModal && <TeamViewModal teams={teams} onClose={() => setShowTeamsModal(false)} selectedId={selectedViewTeamId} onSelect={setSelectedViewTeamId} />}

        {/* Notes Modal */}
        {showNotes && (
             <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
                 <div className="bg-slate-800 w-full max-w-lg rounded-2xl border border-slate-600 shadow-2xl overflow-hidden flex flex-col relative">
                     <div className="flex justify-between items-center p-4 border-b border-slate-700 bg-slate-900">
                         <div className="flex items-center space-x-2 text-yellow-400">
                             <StickyNote size={20} />
                             <h2 className="font-teko text-2xl">Manager's Notebook</h2>
                         </div>
                         <button onClick={() => setShowNotes(false)} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition-colors"><X size={20} /></button>
                     </div>
                     <div className="p-4 bg-slate-800 h-96">
                         <textarea 
                            value={userNotes}
                            onChange={(e) => handleSaveNotes(e.target.value)}
                            placeholder="Write your auction strategies, targets, and observations here..."
                            className="w-full h-full bg-slate-900/50 border border-slate-700 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-yellow-500/50 resize-none font-mono text-sm leading-relaxed"
                         />
                     </div>
                 </div>
             </div>
        )}

        <div className="flex-1 flex overflow-hidden relative">
             {/* Left Log Panel */}
             <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col hidden xl:flex z-20 shrink-0">
                 <div className="p-4 bg-slate-800/80 backdrop-blur border-b border-slate-700 font-bold text-xs uppercase tracking-widest text-slate-400">Live Feed</div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs">
                     {logs.map((log) => (
                         <div key={log.id} className={`p-3 rounded border-l-2 ${log.type === 'sold' ? 'bg-green-900/10 border-green-500 text-green-400' : 'bg-slate-800 border-slate-600 text-slate-300'}`}>
                             <div className="flex justify-between opacity-50 mb-1"><span>{log.type}</span><span>{log.timestamp}</span></div>
                             {log.message}
                         </div>
                     ))}
                     <div ref={logsEndRef} />
                 </div>
             </div>

             {/* Center Arena */}
             <div className="flex-1 flex flex-col items-center overflow-y-auto p-8 relative pt-24">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-950 to-slate-950 pointer-events-none"></div>
                <div className="z-10 bg-slate-800 px-4 py-1 rounded-full mb-6 text-xs font-bold uppercase tracking-widest text-blue-300 border border-blue-500/30">{currentSet}</div>
                
                {/* Status Overlays */}
                {(auctionStatus === 'ONCE' || auctionStatus === 'TWICE') && (
                     <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
                         <div className={`text-9xl font-teko font-black tracking-tighter drop-shadow-[0_0_50px_rgba(0,0,0,0.8)] animate-bounce ${auctionStatus === 'ONCE' ? 'text-yellow-400' : 'text-red-500'}`}>
                             {auctionStatus === 'ONCE' ? "GOING ONCE..." : "GOING TWICE..."}
                         </div>
                     </div>
                )}
                {auctionStatus === 'SOLD' && (
                     <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
                         <div className="text-9xl font-teko font-black text-green-500 tracking-tighter drop-shadow-[0_0_50px_rgba(0,0,0,0.8)] animate-pulse">
                             SOLD!
                         </div>
                     </div>
                )}

                <div className="w-full max-w-lg mb-8 relative z-20">
                     <PlayerCard 
                        player={currentPlayer} 
                        currentTeam={userTeam} 
                        isSold={auctionStatus === 'SOLD'} 
                        soldTo={currentBid ? teams.find(t=>t.id===currentBid.teamId)?.name : undefined} 
                        soldTeam={currentBid ? teams.find(t=>t.id===currentBid.teamId) : undefined} 
                        soldAmount={currentBid?.amount} 
                    />
                </div>

                {/* Bid Display Panel */}
                <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 w-full max-w-md text-center z-20 relative overflow-hidden shadow-2xl min-h-[140px] flex flex-col justify-center">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-50"></div>
                    
                    <div className="text-xs uppercase tracking-widest text-slate-500 mb-4 font-bold">
                        {currentBid ? "Current High Bid" : "Auction Status"}
                    </div>
                    
                    {currentBid ? (
                        <div className="animate-fadeIn">
                            <div className="text-6xl font-teko font-bold text-yellow-400 mb-3 tracking-wide leading-none drop-shadow-lg">
                                ₹ {currentBid.amount.toFixed(2)} <span className="text-2xl text-yellow-600/70 font-sans font-normal">Cr</span>
                            </div>
                            <div className="flex items-center justify-center space-x-3 bg-slate-800/80 backdrop-blur-sm py-2 px-4 rounded-lg mx-auto max-w-[240px] border border-yellow-500/30 shadow-lg">
                                {teams.find(t=>t.id===currentBid.teamId) && (
                                    <TeamLogo 
                                        shortName={teams.find(t=>t.id===currentBid.teamId)!.shortName} 
                                        color1={teams.find(t=>t.id===currentBid.teamId)!.primaryColor} 
                                        color2={teams.find(t=>t.id===currentBid.teamId)!.secondaryColor} 
                                        size="sm" 
                                    />
                                )}
                                <div className="text-sm text-yellow-100 font-bold tracking-wide uppercase">
                                    {teams.find(t=>t.id===currentBid.teamId)?.shortName}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="animate-pulse">
                            <div className="text-5xl font-teko font-bold text-white leading-none mb-2 drop-shadow-md">
                                ₹ {currentPlayer.basePrice.toFixed(2)} <span className="text-2xl text-slate-400 font-sans font-normal">Cr</span>
                            </div>
                            <div className="inline-block bg-slate-800 text-slate-300 px-3 py-1 rounded text-xs uppercase tracking-wider font-bold border border-slate-700">Waiting for Opening Bid</div>
                        </div>
                    )}
                </div>
             </div>

             {/* Right Controls */}
             <div className="w-96 bg-slate-900 border-l border-slate-800 flex flex-col z-20">
                 <div className="p-4 bg-slate-800 border-b border-slate-700">
                     <div className="flex justify-between items-center mb-2">
                         <div className="flex items-center space-x-2">
                             <TeamLogo shortName={userTeam.shortName} color1={userTeam.primaryColor} color2={userTeam.secondaryColor} size="sm" />
                             <div className="font-bold text-white leading-tight">{userTeam.shortName} Squad</div>
                         </div>
                         <div className="text-green-400 font-mono font-bold">₹{userTeam.purse.toFixed(2)} Cr</div>
                     </div>
                     <div className="text-[10px] text-slate-400 flex justify-between mb-2">
                        <span>Squad: {userTeam.squad.length}/{MAX_SQUAD_SIZE}</span>
                        <span className={userTeam.overseasCount >= MAX_OVERSEAS ? "text-red-400" : ""}>Overseas: {userTeam.overseasCount}/{MAX_OVERSEAS}</span>
                     </div>
                     <div className="flex space-x-2 mt-3">
                        {['ALL', Role.BATTER, Role.BOWLER_PACE, Role.ALL_ROUNDER, Role.WICKET_KEEPER].map(r => (
                            <button key={r} onClick={() => setSquadFilter(r as any)} className={`px-2 py-1 text-[10px] rounded ${squadFilter === r ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400'}`}>{r === 'ALL' ? 'All' : r.substring(0,3)}</button>
                        ))}
                     </div>
                 </div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-2">
                     {filteredSquad.map(p => (
                         <div key={p.id} className="flex justify-between p-2 bg-slate-800 rounded border border-slate-700 text-xs">
                             <div><span className="font-bold block">{p.name}</span><span className="text-slate-500">{p.role}</span></div>
                             <span className="text-green-400 font-bold">₹{(p.soldPrice || p.basePrice).toFixed(2)}</span>
                         </div>
                     ))}
                 </div>
                 <div className="p-4 border-t border-slate-700 bg-slate-800">
                     <div className="flex gap-2 mb-3">
                        <button onClick={() => isJumpBid ? handleManualBid() : placeBid(userTeamId)} disabled={!canBid} className={`flex-1 py-3 rounded-lg font-bold text-lg uppercase tracking-wider ${canBid ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/20' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}>
                            {isJumpBid ? `JUMP ₹${customBidAmount}` : `BID ₹${minNextBid.toFixed(2)}`}
                        </button>
                        <button 
                            onClick={undoLastBid} 
                            disabled={!canUndo} 
                            className={`px-3 rounded-lg flex items-center justify-center transition-colors ${canUndo ? 'bg-slate-700 hover:bg-slate-600 text-yellow-500' : 'bg-slate-800 text-slate-600 cursor-not-allowed'}`}
                            title={hasUndone ? "Undo already used for this player" : "Undo last bid (Once per player)"}
                        >
                            <RotateCcw size={20} />
                        </button>
                     </div>
                     <input type="number" value={customBidAmount} onChange={e => setCustomBidAmount(e.target.value)} placeholder="Custom Amount" className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-white text-sm focus:border-blue-500 outline-none transition-colors" />
                     {!canAfford && <div className="text-[10px] text-red-400 text-center mt-2">Insufficient Funds</div>}
                     {isFull && <div className="text-[10px] text-red-400 text-center mt-2">Squad Full</div>}
                     {isOverseasFull && <div className="text-[10px] text-red-400 text-center mt-2">Overseas Limit Reached</div>}
                 </div>
             </div>
        </div>
      </div>
    );
  }

  // --- Season / Match Hub ---
  if (phase === GamePhase.SEASON_HUB || phase === GamePhase.MATCH_SCORECARD || phase === GamePhase.SEASON_END) {
      const getStatLeader = (type: 'runs' | 'wickets') => {
          if (seasonStats.length === 0) return null;
          const sorted = [...seasonStats].sort((a,b) => type === 'runs' ? b.runs - a.runs : b.wickets - a.wickets);
          return { player: PLAYERS.find(p => p.id === sorted[0].playerId), stats: sorted[0] };
      }
      const orangeCap = getStatLeader('runs'); 
      const purpleCap = getStatLeader('wickets');

      return (
          <div className="min-h-screen bg-slate-950 text-white flex flex-col">
              <div className="bg-slate-900 border-b border-slate-800 p-4 flex justify-between items-center shadow-lg">
                  <div className="flex items-center space-x-3">
                      <TeamLogo shortName={userTeam!.shortName} color1={userTeam!.primaryColor} color2={userTeam!.secondaryColor} size="md" />
                      <h1 className="text-3xl font-teko text-blue-400">IPL {currentYear} Season</h1>
                  </div>
                  <div className="flex space-x-3">
                       {phase !== GamePhase.SEASON_END && (
                           <>
                            <button onClick={playNextMatch} disabled={simulating} className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 rounded-lg font-bold text-sm"><Play size={16} /> <span>Sim Match</span></button>
                            <button onClick={simEntireSeason} disabled={simulating} className="flex items-center space-x-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 px-4 py-2 rounded-lg font-bold text-sm min-w-[140px] justify-center">{simulating ? <span>Simulating...</span> : <> <FastForward size={16} /> <span>Sim Season</span> </>}</button>
                           </>
                       )}
                       {phase === GamePhase.SEASON_END && (
                           <button onClick={startNextSeason} className="flex items-center space-x-2 bg-green-600 hover:bg-green-500 px-4 py-2 rounded-lg font-bold text-sm animate-bounce shadow-lg"><SkipForward size={16} /> <span>Proceed to {currentYear + 1}</span></button>
                       )}
                  </div>
              </div>

              <div className="flex flex-1 overflow-hidden">
                  <div className="w-80 bg-slate-900 border-r border-slate-800 overflow-y-auto hidden md:block">
                      <div className="p-4 border-b border-slate-800 font-bold uppercase text-slate-400 text-xs tracking-widest">Points Table</div>
                      {pointsTable.map((row, i) => {
                          const t = teams.find(team => team.id === row.teamId)!;
                          return (
                              <div key={row.teamId} className={`flex items-center justify-between p-3 border-b border-slate-800 ${i < 4 ? 'bg-blue-900/10' : ''}`}>
                                  <div className="flex items-center space-x-3"><span className="text-slate-500 font-mono text-xs w-4">{i + 1}</span>
                                    <TeamLogo shortName={t.shortName} color1={t.primaryColor} color2={t.secondaryColor} size="sm" />
                                    <span className="text-sm font-bold">{t.shortName}</span>
                                    {i === 0 && phase === GamePhase.SEASON_END && <Trophy size={14} className="text-yellow-400" />}
                                  </div>
                                  <div className="text-right"><span className="font-bold text-white block">{row.points}</span><span className="text-[10px] text-slate-500">NRR {row.nrr.toFixed(3)}</span></div>
                              </div>
                          )
                      })}
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 bg-slate-950">
                      <div className="grid grid-cols-2 gap-4 mb-8">
                          <div className="bg-gradient-to-r from-orange-900/40 to-slate-900 p-4 rounded-xl border border-orange-500/30 flex items-center space-x-4"><Crown className="text-orange-500 w-8 h-8" /><div><div className="text-orange-400 text-xs uppercase font-bold tracking-wider">Orange Cap</div><div className="text-xl font-bold">{orangeCap?.player?.name || "TBD"}</div><div className="text-sm text-slate-400">{orangeCap?.stats.runs || 0} Runs</div></div></div>
                          <div className="bg-gradient-to-r from-purple-900/40 to-slate-900 p-4 rounded-xl border border-purple-500/30 flex items-center space-x-4"><Crown className="text-purple-500 w-8 h-8" /><div><div className="text-purple-400 text-xs uppercase font-bold tracking-wider">Purple Cap</div><div className="text-xl font-bold">{purpleCap?.player?.name || "TBD"}</div><div className="text-sm text-slate-400">{purpleCap?.stats.wickets || 0} Wickets</div></div></div>
                      </div>

                      {phase === GamePhase.MATCH_SCORECARD && lastMatchResult ? (
                          <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden animate-fadeIn">
                              <div className="bg-slate-800 p-4 flex justify-between items-center"><h2 className="font-teko text-2xl">Match Result</h2><span className="text-blue-400 font-bold">{lastMatchResult.summary}</span></div>
                              <div className="p-6">
                                  <div className="flex justify-between items-center mb-8">
                                      <div className="text-center flex flex-col items-center">
                                          <TeamLogo shortName={teams.find(t=>t.id===lastMatchResult.teamAId)?.shortName!} color1={teams.find(t=>t.id===lastMatchResult.teamAId)?.primaryColor!} color2={teams.find(t=>t.id===lastMatchResult.teamAId)?.secondaryColor!} size="md" />
                                          <div className="text-4xl font-bold font-teko mt-2">{lastMatchResult.scoreA}/{lastMatchResult.wicketsA}</div>
                                          <div className="text-slate-400 text-sm">{teams.find(t=>t.id===lastMatchResult.teamAId)?.name}</div>
                                      </div>
                                      <div className="text-slate-600 font-bold">VS</div>
                                      <div className="text-center flex flex-col items-center">
                                          <TeamLogo shortName={teams.find(t=>t.id===lastMatchResult.teamBId)?.shortName!} color1={teams.find(t=>t.id===lastMatchResult.teamBId)?.primaryColor!} color2={teams.find(t=>t.id===lastMatchResult.teamBId)?.secondaryColor!} size="md" />
                                          <div className="text-4xl font-bold font-teko mt-2">{lastMatchResult.scoreB}/{lastMatchResult.wicketsB}</div>
                                          <div className="text-slate-400 text-sm">{teams.find(t=>t.id===lastMatchResult.teamBId)?.name}</div>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      ) : (
                          <div className="text-center py-20 text-slate-600"><Activity size={48} className="mx-auto mb-4 opacity-20" /><p>Simulate matches to see results here.</p></div>
                      )}
                  </div>
              </div>
          </div>
      );
  }

  return null;
}