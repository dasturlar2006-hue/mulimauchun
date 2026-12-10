import type { ColorOption, StyleOption, VenueOption } from '../types/invitation';

export const VENUE_OPTIONS: VenueOption[] = [
  {
    id: 'safia',
    name: 'Safia Cafe & Bakery',
    district: 'Mirobod tumani',
    address: 'Taras Shevchenko ko‘chasi, 32-uy, Toshkent',
    description: 'Issiq ichimliklar, nafis shirinliklar va qishki oqshom uchun shinam muhit.',
    imageUrl: '/src/assets/images/venue_safia_cafe_1796856191300.jpg',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Safia+Cafe+Taras+Shevchenko+32+Tashkent',
  },
  {
    id: 'cake-lab',
    name: 'Cake Lab Boulevard',
    district: 'Shayxontohur tumani',
    address: 'O‘qchi ko‘chasi, 1A-uy (Boulevard), Toshkent',
    description: 'Mualliflik desertlari, mayin qahva va sokin suhbat uchun zamonaviy qandolatxona.',
    imageUrl: '/src/assets/images/venue_cake_lab_1796856191287.jpg',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Cake+Lab+Boulevard+Ukchi+1A+Tashkent',
  },
  {
    id: 'tashkent-city-mall',
    name: 'Tashkent City Mall',
    district: 'Shayxontohur tumani',
    address: 'Botir Zokirov ko‘chasi, 7-uy, Toshkent',
    description: 'Yangi yil chiroqlari bilan bezatilgan zamonaviy atrium, restoranlar va sayr maskani.',
    imageUrl: '/src/assets/images/venue_tashkent_city_mall_1796856191808.jpg',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Tashkent+City+Mall+Botir+Zokirov+7+Tashkent',
  },
  {
    id: 'high-town-mall',
    name: 'High Town Mall',
    district: 'Yunusobod tumani',
    address: 'Yangishahar ko‘chasi, 67-uy, Toshkent',
    description: 'Kechki chiroqlar ostidagi zamonaviy savdo va dam olish majmuasi, shinam qahvaxonalar.',
    imageUrl: '/src/assets/images/venue_high_town_mall_1796856192322.jpg',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=High+Town+Mall+Yangishahar+67+Tashkent',
  },
  {
    id: 'tashkent-city-park',
    name: 'Tashkent City Park',
    district: 'Shayxontohur tumani',
    address: 'Tashkent City xalqaro ishbilarmonlik markazi, Toshkent',
    description: 'Qishki kechada yoritilgan xiyobonlar, ko‘l bo‘yi sayri va sokin muhit.',
    imageUrl: '/src/assets/images/venue_tashkent_city_park_1796856192543.jpg',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Tashkent+City+Park+Tashkent',
  },
  {
    id: 'socials-cafe',
    name: 'Socials Cafe',
    district: 'Mirobod tumani',
    address: 'Taras Shevchenko ko‘chasi, 38-uy, Toshkent',
    description: 'Qulay o‘rindiqlar, maxsus qahva va samimiy suhbat uchun zamonaviy kafe.',
    imageUrl: '/src/assets/images/venue_socials_cafe_1796856192813.jpg',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Socials+Cafe+Taras+Shevchenko+38+Tashkent',
  },
];

export const OUTFIT_STYLES: StyleOption[] = [
  {
    id: 'elegant',
    name: 'Elegant',
    subtitle: 'Nafis va jozibador',
    description: 'Ipak matolar, nozik bichimli libos yoki uzun palto va klassik aksessuarlar.',
    accentHex: '#DFC08A',
  },
  {
    id: 'casual-chic',
    name: 'Casual Chic',
    subtitle: 'Erkin va didli',
    description: 'Kundalik qulaylik va nafis detallarning uyg‘unligi, yumshoq trikotaj va shim.',
    accentHex: '#D7C7B2',
  },
  {
    id: 'old-money',
    name: 'Old Money',
    subtitle: 'Sokin hashamat',
    description: 'Kaşemir sviter, klassik palto, toza chiziqlar va minimalistik oltin taqinchoqlar.',
    accentHex: '#C9A461',
  },
  {
    id: 'street-style',
    name: 'Street Style',
    subtitle: 'Zamonaviy shahar ruhi',
    description: 'Oversize kurtka yoki qisqa paltolar, keng shimlar va zamonaviy shahar uslubi.',
    accentHex: '#9FB0CC',
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    subtitle: 'Yagona rang uyg‘unligi',
    description: 'Boshdan-oyoq bir xil rang tonlarida yig‘ilgan sokin va kuchli obraz.',
    accentHex: '#E5E7EB',
  },
  {
    id: 'winter-chic',
    name: 'Winter Chic',
    subtitle: 'Qishki oqshom nafisligi',
    description: 'Issiq jun palto, mayin sharf, zamonaviy etiklar va qishki romantik kayfiyat.',
    accentHex: '#CFE0F5',
  },
  {
    id: 'classic',
    name: 'Classic',
    subtitle: 'Abadiy muvozanat',
    description: 'Tikilgan jaket, klassik shim yoki yubka bilan hech qachon eskirmaydigan uslub.',
    accentHex: '#C4B5A0',
  },
  {
    id: 'sport-casual',
    name: 'Sport Casual',
    subtitle: 'Qulay va yengil',
    description: 'Toza sport elementlari bilan uyg‘unlashgan issiq, erkin va zamonaviy kundalik ko‘rinish.',
    accentHex: '#8EA8C8',
  },
];

export const OUTFIT_COLORS: ColorOption[] = [
  { id: 'black', name: 'Qora', englishName: 'Black', swatchHex: '#11141C', borderHex: '#334155' },
  { id: 'white', name: 'Oq', englishName: 'White', swatchHex: '#F7F7F5', borderHex: '#CBD5E1' },
  { id: 'beige', name: 'Bej', englishName: 'Beige', swatchHex: '#D8C5AA', borderHex: '#BFA98B' },
  { id: 'cream', name: 'Krem', englishName: 'Cream', swatchHex: '#F3E9D2', borderHex: '#DFC08A' },
  { id: 'burgundy', name: 'Bordo', englishName: 'Burgundy', swatchHex: '#681E2B', borderHex: '#8E2D3E' },
  { id: 'grey', name: 'Kulrang', englishName: 'Grey', swatchHex: '#7A8394', borderHex: '#94A3B8' },
  { id: 'navy', name: 'To‘q ko‘k', englishName: 'Navy Blue', swatchHex: '#16284C', borderHex: '#3B5998' },
  { id: 'brown', name: 'Jigarrang', englishName: 'Brown', swatchHex: '#5C4033', borderHex: '#85604E' },
  { id: 'other', name: 'Boshqa', englishName: 'Other', swatchHex: 'linear-gradient(135deg, #DFC08A, #7B9ACC)', borderHex: '#DFC08A' },
];

export const UZBEK_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

export const UZBEK_WEEKDAYS_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

export const UZBEK_WEEKDAYS_FULL = [
  'Yakshanba',
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
];

export function formatUzbekReadableDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(year, month - 1, day);
  return `${year}-yil ${day}-${UZBEK_MONTHS[month - 1].toLowerCase()}, ${UZBEK_WEEKDAYS_FULL[dt.getDay()]}`;
}

export const LETTER_PARAGRAPHS = [
  'Muslima, seni to‘g‘ri endigina tanidim. Birga gaplashdik, suhbat qildik, bir-birimiz haqimizda oz bo‘lsa ham bilib oldik.',
  'Bu uchrashuv unutilmas bo‘lishi uchun mana shu dasturni sen uchun qildim.',
  'To‘g‘ri, ko‘rishgan paytimiz ayta olmasligim mumkin. Sening ko‘zlaring, kulishing menga juda yoqadi. Sening har kulishing mening kun bo‘yi kayfiyatim yaxshi bo‘lishiga sabab bo‘ladi.',
  'Qisqasi, seni yaxshi ko‘rishimni mana shu dasturda pinhona aytishni afzal ko‘rdim.',
];

export const OUTFIT_PERSONAL_MESSAGE =
  'Abdulbosit kiyinishga ko‘p e’tibor berganligi sababli, sen qanday kiyimda borsang, u ham xuddi sening obrazingga mos ravishda tushadigan stilda kiyinib borishini inobatga olyapti.';
