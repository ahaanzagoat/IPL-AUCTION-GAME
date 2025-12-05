import { GoogleGenAI, Type } from "@google/genai";
import { Player, Team } from '../types';

// Initialize the API client
const apiKey = process.env.API_KEY || ''; 
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
}

export const checkApiKey = () => !!ai;

export const getPlayerAnalysis = async (player: Player, team: Team): Promise<string> => {
  if (!ai) return "AI Scout is offline. (Missing API Key)";

  try {
    const prompt = `
      You are an expert IPL Cricket Scout. 
      Analyze if ${team.name} should buy ${player.name} (${player.role}, ${player.country}).
      Base Price: ₹${player.basePrice} Cr.
      Stats: ${JSON.stringify(player.stats)}.
      Current Squad Composition: ${JSON.stringify(team.squad.map(p => ({ name: p.name, role: p.role })))}.
      Remaining Purse: ₹${team.purse.toFixed(2)} Cr.
      
      Give a concise 2-sentence recommendation. Start with "Recommendation: Buy" or "Recommendation: Pass".
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        maxOutputTokens: 100,
        temperature: 0.7,
      }
    });

    return response.text || "No analysis available.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Scout system error. Unable to analyze.";
  }
};

export const getSquadAnalysis = async (team: Team): Promise<string> => {
    if (!ai) return "AI System is offline.";
  
    try {
      const prompt = `
        Analyze the final IPL squad for ${team.name}.
        Squad: ${JSON.stringify(team.squad.map(p => ({ name: p.name, role: p.role, price: p.basePrice })))}.
        Remaining Purse: ${team.purse} Cr.
        
        Provide a short paragraph on the team's balance, strengths, and weaknesses.
      `;
  
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          maxOutputTokens: 200,
          temperature: 0.7,
        }
      });
  
      return response.text || "Analysis unavailable.";
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Unable to generate squad report.";
    }
  };

export type AuctioneerPersonality = 'Excited' | 'Calm' | 'Aggressive' | 'Professional';

export const getAuctioneerMessage = async (
    player: Player, 
    type: 'INTRO' | 'SOLD' | 'UNSOLD', 
    details?: { price?: number, team?: string },
    personality: AuctioneerPersonality = 'Professional'
): Promise<string> => {
    if (!ai) return ""; 

    let styleInstruction = "";
    switch(personality) {
        case 'Excited': styleInstruction = "Use high energy, exclamation marks, and hype up the crowd! Be dramatic."; break;
        case 'Calm': styleInstruction = "Be composed, steady, and methodical. Speak like a classic cricket commentator."; break;
        case 'Aggressive': styleInstruction = "Be fast-paced, push for higher bids, and challenge the teams to spend money."; break;
        case 'Professional': default: styleInstruction = "Be polite, clear, and efficient."; break;
    }

    let prompt = "";
    if (type === 'INTRO') {
        prompt = `Act as an IPL Auctioneer with a ${personality} personality. ${styleInstruction}
        Introduce the next player: ${player.name}, a ${player.role} from ${player.country}. 
        Base Price: ₹${player.basePrice} Cr. 
        Key Stats: ${JSON.stringify(player.stats)}.
        Keep it punchy. Max 25 words.`;
    } else if (type === 'SOLD') {
        prompt = `Act as an IPL Auctioneer with a ${personality} personality. ${styleInstruction}
        ${player.name} sold to ${details?.team} for ₹${details?.price} Cr. 
        React to the price. Max 15 words.`;
    } else if (type === 'UNSOLD') {
        prompt = `Act as an IPL Auctioneer with a ${personality} personality. ${styleInstruction}
        ${player.name} remains unsold. Move on. Max 10 words.`;
    }

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                maxOutputTokens: 60,
                temperature: 0.9,
            }
        });

        return response.text?.trim() || "";
    } catch (error) {
        console.error("Gemini Auctioneer Error:", error);
        return "";
    }
};