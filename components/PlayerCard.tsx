import React, { useState } from 'react';
import { Player, Team, Role } from '../types';
import { User, Activity, Globe, Zap, BarChart3, Sword, Shield, Crosshair } from 'lucide-react';
import { getPlayerAnalysis } from '../services/geminiService';
import TeamLogo from './TeamLogo';

interface PlayerCardProps {
  player: Player;
  currentTeam: Team;
  isSold: boolean;
  soldTo?: string;
  soldTeam?: Team;
  soldAmount?: number;
}

const PlayerCard: React.FC<PlayerCardProps> = ({ player, currentTeam, isSold, soldTo, soldTeam, soldAmount }) => {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  const handleAskScout = async () => {
    setLoadingAnalysis(true);
    const result = await getPlayerAnalysis(player, currentTeam);
    setAnalysis(result);
    setLoadingAnalysis(false);
  };

  const getRoleIcon = (role: Role, className = "w-5 h-5") => {
    switch (role) {
      case Role.BATTER: return <Sword className={className} />;
      case Role.BOWLER_PACE: return <Zap className={className} />;
      case Role.BOWLER_SPIN: return <Activity className={className} />;
      case Role.WICKET_KEEPER: return <Shield className={className} />;
      case Role.ALL_ROUNDER: return <Crosshair className={className} />;
      default: return <User className={className} />;
    }
  };

  const getRoleColor = (role: Role) => {
    switch (role) {
      case Role.BATTER: return 'from-blue-600 to-blue-900';
      case Role.BOWLER_PACE: return 'from-red-600 to-red-900';
      case Role.BOWLER_SPIN: return 'from-purple-600 to-purple-900';
      case Role.WICKET_KEEPER: return 'from-yellow-600 to-yellow-900';
      case Role.ALL_ROUNDER: return 'from-emerald-600 to-emerald-900';
      default: return 'from-slate-600 to-slate-900';
    }
  }

  const getRoleBadgeColor = (role: Role) => {
    switch (role) {
      case Role.BATTER: return 'bg-blue-500 text-white border-blue-400';
      case Role.BOWLER_PACE: return 'bg-red-500 text-white border-red-400';
      case Role.BOWLER_SPIN: return 'bg-purple-500 text-white border-purple-400';
      case Role.WICKET_KEEPER: return 'bg-yellow-500 text-black border-yellow-400';
      case Role.ALL_ROUNDER: return 'bg-emerald-500 text-white border-emerald-400';
      default: return 'bg-slate-500 text-white border-slate-400';
    }
  }

  const getRoleTint = (role: Role) => {
     switch (role) {
      case Role.BATTER: return 'bg-blue-900/20 border-blue-500/20';
      case Role.BOWLER_PACE: return 'bg-red-900/20 border-red-500/20';
      case Role.BOWLER_SPIN: return 'bg-purple-900/20 border-purple-500/20';
      case Role.WICKET_KEEPER: return 'bg-yellow-900/20 border-yellow-500/20';
      case Role.ALL_ROUNDER: return 'bg-emerald-900/20 border-emerald-500/20';
      default: return 'bg-slate-900/50 border-slate-700/50';
    } 
  }

  return (
    <div className="w-full max-w-lg mx-auto bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-700 relative group transition-all duration-500">
      
      {/* Dynamic Background Tint based on Role for the whole card */}
      <div className={`absolute inset-0 pointer-events-none opacity-10 ${getRoleColor(player.role).replace('from-', 'bg-').split(' ')[0]}`}></div>

      {/* Top Border Gradient */}
      <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${getRoleColor(player.role)}`}></div>
      
      {/* Role Badge (Top Left) */}
      <div className="absolute top-4 left-4 z-30">
        <div className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg shadow-lg border backdrop-blur-md ${getRoleBadgeColor(player.role)}`}>
             {getRoleIcon(player.role, "w-4 h-4")}
             <span className="text-xs font-bold uppercase tracking-wider">{player.role}</span>
        </div>
      </div>

      {/* Status Badge (Top Right) */}
      <div className="absolute top-4 right-4 z-30">
        {isSold ? (
          <div className="flex flex-col items-end">
              <span className="bg-red-600 text-white px-4 py-1 rounded-full font-bold animate-pulse shadow-lg text-sm mb-1 uppercase tracking-wider border border-red-400">
                SOLD
              </span>
          </div>
        ) : (
          <span className="bg-green-600/90 backdrop-blur text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg border border-green-400/30">
            Current Player
          </span>
        )}
      </div>

      {/* Player Image Area */}
      <div className={`h-72 bg-gradient-to-br ${getRoleColor(player.role)} relative flex items-center justify-center overflow-hidden`}>
        {/* Pattern */}
        <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/diagmonds-light.png')]"></div>
        
        {/* Giant Watermark Icon */}
        <div className="absolute right-[-20px] top-[-20px] opacity-10 rotate-12 transform scale-150 text-white">
            {getRoleIcon(player.role, "w-64 h-64")}
        </div>

        {player.imgUrl ? (
             <img src={player.imgUrl} alt={player.name} className="h-full w-full object-cover z-10 relative" />
        ) : (
            <div className="relative z-10 flex flex-col items-center">
                <div className="w-32 h-32 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border-2 border-white/20 mb-4 shadow-[0_0_20px_rgba(0,0,0,0.3)]">
                    {getRoleIcon(player.role, "w-16 h-16 text-white drop-shadow-lg")}
                </div>
            </div>
        )}
        
         <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-slate-900 via-slate-900/80 to-transparent z-10"></div>
         
         <div className="absolute bottom-6 left-6 z-20">
            <h2 className="text-4xl font-bold font-teko text-white drop-shadow-md tracking-wide mb-1 leading-none">{player.name}</h2>
            <div className="flex items-center space-x-3 text-slate-200 text-sm font-medium">
                <span className="flex items-center space-x-1 bg-black/30 px-2 py-0.5 rounded border border-white/10 backdrop-blur-sm">
                   <Globe className="w-3 h-3 text-blue-300" />
                   <span>{player.country}</span>
                </span>
            </div>
         </div>
      </div>

      {/* Info Section */}
      <div className="p-6 pt-2 bg-slate-900 relative z-20">
        
        {/* Price & Rating Cards */}
        <div className="grid grid-cols-2 gap-4 mb-6 -mt-10">
            <div className="bg-slate-800/90 backdrop-blur p-4 rounded-xl border border-slate-600 shadow-lg transform transition hover:-translate-y-1">
                <div className="text-slate-400 text-[10px] uppercase tracking-wider font-bold mb-1">Base Price</div>
                <div className="text-2xl font-teko font-bold text-white">₹ {player.basePrice} <span className="text-lg text-slate-500">Cr</span></div>
            </div>
            {isSold && soldTo ? (
                <div className="bg-gradient-to-br from-yellow-500/20 to-yellow-600/10 backdrop-blur p-4 rounded-xl border border-yellow-500/50 shadow-lg transform transition hover:-translate-y-1 relative overflow-hidden">
                     <div className="relative z-10">
                        <div className="text-yellow-200 text-[10px] uppercase tracking-wider font-bold mb-1">Sold To</div>
                        <div className="flex items-center space-x-2">
                             {soldTeam && <TeamLogo shortName={soldTeam.shortName} color1={soldTeam.primaryColor} color2={soldTeam.secondaryColor} size="sm" />}
                             <div className="text-2xl font-teko font-bold text-yellow-400 leading-none">₹ {soldAmount?.toFixed(2)} <span className="text-lg text-yellow-600/70">Cr</span></div>
                        </div>
                     </div>
                </div>
            ) : (
                <div className="bg-slate-800/90 backdrop-blur p-4 rounded-xl border border-slate-600 shadow-lg flex items-center justify-between">
                     <div>
                        <div className="text-slate-400 text-[10px] uppercase tracking-wider font-bold mb-1">Rating</div>
                        <div className="text-2xl font-teko font-bold text-blue-400">{player.rating}</div>
                     </div>
                     <div className="h-8 w-8 rounded-full border-2 border-blue-500/30 flex items-center justify-center">
                        <Activity className="w-4 h-4 text-blue-400" />
                     </div>
                </div>
            )}
        </div>

        {/* Detailed Stats Grid with Role Tint */}
        <div className={`rounded-xl p-4 border mb-6 transition-colors duration-500 ${getRoleTint(player.role)}`}>
            <div className="text-xs text-slate-500 uppercase tracking-widest font-bold mb-3 flex items-center">
                <BarChart3 className="w-3 h-3 mr-2" />
                Career Statistics
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                    <div className="text-[10px] text-slate-500 uppercase mb-1">Matches</div>
                    <div className="font-mono font-bold text-white">{player.stats.matches}</div>
                </div>
                
                {/* Batting Stats */}
                {(player.stats.runs !== undefined || player.role === Role.BATTER || player.role === Role.WICKET_KEEPER || player.role === Role.ALL_ROUNDER) && (
                    <>
                        <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                            <div className="text-[10px] text-slate-500 uppercase mb-1">Runs</div>
                            <div className="font-mono font-bold text-blue-300">{player.stats.runs || 0}</div>
                        </div>
                        <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                            <div className="text-[10px] text-slate-500 uppercase mb-1">Avg</div>
                            <div className="font-mono font-bold text-white">{player.stats.average || '-'}</div>
                        </div>
                        <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                            <div className="text-[10px] text-slate-500 uppercase mb-1">S.Rate</div>
                            <div className="font-mono font-bold text-white">{player.stats.strikeRate || '-'}</div>
                        </div>
                    </>
                )}

                {/* Bowling Stats - Rendered additionally for ARs or exclusively for Bowlers */}
                {(player.stats.wickets !== undefined || player.role === Role.BOWLER_PACE || player.role === Role.BOWLER_SPIN || player.role === Role.ALL_ROUNDER) && (
                    <>
                        <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                            <div className="text-[10px] text-slate-500 uppercase mb-1">Wickets</div>
                            <div className="font-mono font-bold text-red-300">{player.stats.wickets || 0}</div>
                        </div>
                        <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                            <div className="text-[10px] text-slate-500 uppercase mb-1">Economy</div>
                            <div className="font-mono font-bold text-white">{player.stats.economy || '-'}</div>
                        </div>
                        {/* Only show Bowling Average if we have space or it's relevant */}
                         <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-700/50">
                            <div className="text-[10px] text-slate-500 uppercase mb-1">Bowl Avg</div>
                            <div className="font-mono font-bold text-white">{player.stats.average || '-'}</div>
                         </div>
                    </>
                )}
            </div>
        </div>

        {/* AI Scout Section */}
        {!isSold && (
            <div className="mt-2">
                {!analysis ? (
                    <button 
                        onClick={handleAskScout}
                        disabled={loadingAnalysis}
                        className="w-full py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-sm font-bold uppercase tracking-wider rounded-xl flex items-center justify-center space-x-2 transition-all shadow-lg hover:shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed group-hover:translate-y-0"
                    >
                        {loadingAnalysis ? (
                            <div className="flex items-center">
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                                <span>Analyzing Data...</span>
                            </div>
                        ) : (
                            <>
                                <BarChart3 className="w-4 h-4" />
                                <span>Get Scout Report</span>
                            </>
                        )}
                    </button>
                ) : (
                    <div className="bg-indigo-900/40 border border-indigo-500/30 p-4 rounded-xl animate-fadeIn">
                        <div className="flex items-center space-x-2 mb-2">
                            <div className="p-1 bg-indigo-500/20 rounded-full">
                                <BarChart3 className="w-4 h-4 text-indigo-300" />
                            </div>
                            <span className="text-xs font-bold text-indigo-300 uppercase tracking-widest">Gemini Scout</span>
                        </div>
                        <p className="text-sm text-indigo-100 leading-relaxed italic border-l-2 border-indigo-500 pl-3">"{analysis}"</p>
                    </div>
                )}
            </div>
        )}
      </div>
    </div>
  );
};

export default PlayerCard;