// NPC text messages (phone, §17.3): short, texty, per-sender pools.
// The nightly sender rotates by day; the body indexes the same way.
export interface TextMessage {
  from: string; // npc id or 'bank'
  fromName: string;
  body: string;
  day: number;
}

export const npcTexts: Record<string, string[]> = {
  npc_dalena: [
    'Sunset tour at five! Isuot mo ang smile, hindi ang flip-flops lang. 🌅',
    'May umabsent na guest sa cabana — kaya mo bang pasukin ang guide duty?',
  ],
  npc_torre_hr: [
    'Applied sa Torre? Dalhan mo ng NBI clearance at resume, tapos usap tayo. 💼',
    'Early ka ngayon ah. Ganyan ang hinahanap ko sa Team Lead position.',
  ],
  npc_tala_cto: [
    'Server red ba? Ticket muna bago panic. 🖥️',
    'Natapos mo ba ang training module? Ang technical skill ang currency dito.',
  ],
  npc_aling_rosa: [
    'Anak, may bagong dating na tuyo. Sabihin mo lang kung gusto mo. 🐟',
    'Ipon muna bago luho, ha. Ganda ng standing mo sa bank, keep it up.',
    'Payong ₱120 pa rin dito. Kahit hindi umuulan, may silica ako. 🌂',
  ],
  npc_mang_domeng: [
    'Boss, sakay bukas — alam ko na ang oras ng ala-ala mo. 🛺',
    'Ingat sa pag-uwi, dilim na sa kanto.',
    'Bente ang trike kapag bagyo. Sabi ko na nga ba, mag-payong ka. 🌧️',
  ],
  npc_ate_liza: [
    'May bagong job order dito sa center. Puntahan mo kapag libre ka. 💼',
    'Huwag mong kalimutan ang resume bukas, ha.',
    'Congrats pala sa training — kita naman ang laki ng linya mo ngayon.',
  ],
  npc_dr_cruz: [
    'Dalawang basong tubig bago matulog. Ganoon dapat. 🩺',
    'Kapag sumakit ang katawan mo, dumaan ka sa clinic — huwag mo nang hintayin.',
    'Ang tulog ay parte ng trabaho rin. 8 hours, sapat na.',
  ],
  npc_kuya_ben: [
    'May natirang adobo. Claim mo bukas bago mag-alas-syete. 🍲',
    'Extra rice na naman? Ikaw ha. Pero sige, meron pa.',
    'Mainit ang lugaw sa umaga — libre ang sabaw kapag bagyo.',
  ],
  npc_mang_berto: [
    'Maaga ang catch bukas — 4AM ang linya. 🐟',
    'Solid ang tuyo ngayong araw. Pasensya na sa amoy, ha.',
    'Kapag kaya mo na ang buong linya mag-isa, Lead Porter ka na.',
  ],
};
