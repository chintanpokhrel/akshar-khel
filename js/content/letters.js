// वर्णमाला — every letter the app teaches, in recitation (Sanskrit varga) order.
// `word`: the example word (must exist in words.js). `hint`: a note for the parent when recording,
// where everyday Nepali speech differs from Sanskrit pronunciation. The app leans to Sanskrit there.
// Hints were written by an AI and are not reviewed — change any that do not match how you teach it.

export const LETTERS = [
  // स्वर
  { l: 'अ', kind: 'svara', word: 'अण्डा' },
  { l: 'आ', kind: 'svara', word: 'आकाश' },
  { l: 'इ', kind: 'svara', word: 'इन्द्रेणी' },
  { l: 'ई', kind: 'svara', word: 'ईश्वर', hint: 'इ भन्दा दुई गुणा लामो' },
  { l: 'उ', kind: 'svara', word: 'उल्लु' },
  { l: 'ऊ', kind: 'svara', word: 'ऊँट', hint: 'उ भन्दा दुई गुणा लामो' },
  { l: 'ऋ', kind: 'svara', word: 'ऋषि', hint: 'मूर्धन्य स्वर ऋ (ṛ); "रि" भन्दा छोटो, र जस्तै तर स्वर' },
  { l: 'ए', kind: 'svara', word: 'एक' },
  { l: 'ऐ', kind: 'svara', word: 'ऐना', hint: 'संस्कृत: अइ (ai)' },
  { l: 'ओ', kind: 'svara', word: 'ओठ' },
  { l: 'औ', kind: 'svara', word: 'औषधि', hint: 'संस्कृत: अउ (au)' },
  { l: 'अं', kind: 'ayogavaha', word: 'अंगुर', hint: 'अनुस्वार: अं (aṃ)' },
  { l: 'अः', kind: 'ayogavaha', word: 'दुःख', hint: 'विसर्ग: अः — अ पछि हल्का ह (aḥ)' },
  // कवर्ग … पवर्ग
  { l: 'क', kind: 'vyanjana', word: 'कमल' },
  { l: 'ख', kind: 'vyanjana', word: 'खरायो' },
  { l: 'ग', kind: 'vyanjana', word: 'गाई' },
  { l: 'घ', kind: 'vyanjana', word: 'घर' },
  { l: 'ङ', kind: 'vyanjana', word: 'शङ्ख', hint: 'कण्ठ्य नासिक्य: ङ (ṅa)' },
  { l: 'च', kind: 'vyanjana', word: 'चन्द्रमा' },
  { l: 'छ', kind: 'vyanjana', word: 'छाता' },
  { l: 'ज', kind: 'vyanjana', word: 'जल' },
  { l: 'झ', kind: 'vyanjana', word: 'झण्डा' },
  { l: 'ञ', kind: 'vyanjana', word: 'अञ्जलि', hint: 'तालव्य नासिक्य: ञ (ña)' },
  { l: 'ट', kind: 'vyanjana', word: 'टोपी' },
  { l: 'ठ', kind: 'vyanjana', word: 'पाठ' },
  { l: 'ड', kind: 'vyanjana', word: 'डमरु' },
  { l: 'ढ', kind: 'vyanjana', word: 'ढोल' },
  { l: 'ण', kind: 'vyanjana', word: 'बाण', hint: 'मूर्धन्य: जिब्रो उल्टाएर ण (ṇa); न होइन' },
  { l: 'त', kind: 'vyanjana', word: 'तारा' },
  { l: 'थ', kind: 'vyanjana', word: 'थाल' },
  { l: 'द', kind: 'vyanjana', word: 'दाँत' },
  { l: 'ध', kind: 'vyanjana', word: 'धन' },
  { l: 'न', kind: 'vyanjana', word: 'नदी' },
  { l: 'प', kind: 'vyanjana', word: 'पुस्तक' },
  { l: 'फ', kind: 'vyanjana', word: 'फल' },
  { l: 'ब', kind: 'vyanjana', word: 'बाघ' },
  { l: 'भ', kind: 'vyanjana', word: 'भालु' },
  { l: 'म', kind: 'vyanjana', word: 'मयूर' },
  // अन्तःस्थ, ऊष्म
  { l: 'य', kind: 'vyanjana', word: 'यन्त्र', hint: 'य (ya); ज होइन' },
  { l: 'र', kind: 'vyanjana', word: 'राजा' },
  { l: 'ल', kind: 'vyanjana', word: 'लसुन' },
  { l: 'व', kind: 'vyanjana', word: 'वन', hint: 'दन्तोष्ठ्य व (va/wa); ब होइन' },
  { l: 'श', kind: 'vyanjana', word: 'शिशु', hint: 'तालव्य श (śa)' },
  { l: 'ष', kind: 'vyanjana', word: 'मेष', hint: 'मूर्धन्य ष (ṣa): जिब्रो उल्टाएर; "ख" होइन' },
  { l: 'स', kind: 'vyanjana', word: 'सूर्य', hint: 'दन्त्य स (sa)' },
  { l: 'ह', kind: 'vyanjana', word: 'हात्ती' },
  // संयुक्त (Nepali varnamala lists them; Sanskrit treats them as conjuncts)
  { l: 'क्ष', kind: 'yukta', word: 'वृक्ष', hint: 'क् + ष (kṣa)' },
  { l: 'त्र', kind: 'yukta', word: 'त्रिशूल', hint: 'त् + र (tra)' },
  { l: 'ज्ञ', kind: 'yukta', word: 'ज्ञान', hint: 'संस्कृत: ज् + ञ (jña); नेपाली बोलीमा "ग्य"' },
];

export const LETTER = Object.fromEntries(LETTERS.map((x) => [x.l, x]));
