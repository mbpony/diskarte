// Kapitbahay tsismis: NPCs notice the world — rain, luxuries, debts, hunger.
// Pure context→line mapping so it's testable without Phaser or the sim.
export interface GossipContext {
  npcId: string;
  raining: boolean;
  umbrellaOn: boolean;
  luxuryWorn: string[]; // equipped luxury ids (necklace / watch / earrings)
  loanDueInDays: number | null; // days until the next installment is due
  hunger: number;
  mood: number;
}

const RAIN: Record<string, string> = {
  npc_aling_rosa: 'Umuulan! May payong dito, ₱120 lang — huwag ka nang magpabasa, anak.',
  npc_mang_domeng: "Umuulan, boss — bente ang trike ngayon, basang-basa kasi ang upuan ko eh.",
  npc_ate_liza: 'Umuulan. Kapag may interview ka, unahin ang payong bago ang porma.',
  npc_dr_cruz: 'Umuulan. Payong, tuyong damit, mainit na sabaw — tatlo laban sa sipon.',
  npc_kuya_ben: 'Umuulan? Pasok na — mainit pa ang lugaw, libre ang sabaw.',
  npc_mang_berto: 'Umuulan — walang linya ng bangka ngayon. Balik ka kapag sumikat ang araw.',
  npc_torre_hr: 'Umuulan. Ang interview ay hindi nauuposong sa ulan — dumating ka pa rin.',
  npc_tala_cto: 'Umuulan? Yun ang oras ng servers na mag-overheat. Pasok ka pa rin. 🌧️',
  npc_dalena: 'Umuulan sa isla — nagbubuhos ang mga turista ng halo-halo sa loob. 🌧️',
};
const RAIN_ANY = 'Umuulan — kumuha ka ng payong sa tindahan, ₱120 lang.';

const LOAN: Record<string, string> = {
  npc_mang_domeng: 'May installment ka yata kaunti na lang — daan ka sa bank bago ka pa mahirapan.',
  npc_aling_rosa: 'Anak, may hulog ka yata this week — bago pa ang chismis, bayad muna.',
};
const LOAN_ANY = 'May due ka yata sa Linggo — huwag nang hintayin ang notice.';

const LUXURY: Record<string, string> = {
  npc_aling_rosa: 'Ay! Bagong alahas? Umangat ang buhay mo ah — ikukuwento ko ito sa mga kumare ko, ha!',
  npc_ate_liza: 'Ang ganda ng suot mo — bagong yaman? Pang-promotion ang dating.',
  npc_torre_hr: 'Corporate poise. Pair it with punctuality and you will go far.',
  npc_dalena: 'Island ang peg! Bagong alahas, bagong aura — pang-resort brochure ka na talaga.',
};
const LUXURY_ANY = 'Bagong alahas ha. Ingatan mo baka mabitawan sa sakay.';

const HUNGRY: Record<string, string> = {
  npc_kuya_ben: 'Kumain ka na ba? Mukhang hindi eh — mainit pa ang lugaw, halika.',
};
const HUNGRY_ANY = 'Ang hina mo yata ngayon — kumain ka muna bago maglakad-lakad.';

const MOOD: Record<string, string> = {
  npc_dr_cruz: 'Mukhang bigat ng loob mo. Pasya sa kapilya, mag-light ng kandila — makakatulong.',
};
const MOOD_ANY = 'Sandaling pahinga sa kapilya — mabuti sa ulo ang tahimik.';

const pick = (map: Record<string, string>, npcId: string, fallback: string): string =>
  map[npcId] ?? fallback;

export function gossipLine(ctx: GossipContext): { tag: string; line: string } | null {
  if (ctx.raining && !ctx.umbrellaOn) return { tag: 'rain', line: pick(RAIN, ctx.npcId, RAIN_ANY) };
  if (ctx.loanDueInDays !== null && ctx.loanDueInDays <= 3) {
    return { tag: 'loan', line: pick(LOAN, ctx.npcId, LOAN_ANY) };
  }
  if (ctx.luxuryWorn.length > 0) return { tag: 'luxury', line: pick(LUXURY, ctx.npcId, LUXURY_ANY) };
  if (ctx.hunger < 30) return { tag: 'hungry', line: pick(HUNGRY, ctx.npcId, HUNGRY_ANY) };
  if (ctx.mood < 35) return { tag: 'mood', line: pick(MOOD, ctx.npcId, MOOD_ANY) };
  return null;
}
