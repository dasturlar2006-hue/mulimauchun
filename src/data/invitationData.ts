import type { ColorOption, StyleOption, VenueOption } from '../types/invitation';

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

const UZBEK_MONTHS_LOWER = UZBEK_MONTHS.map((m) => m.toLowerCase());

export const UZBEK_WEEKDAYS_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

const UZBEK_WEEKDAYS_FULL = [
  'Yakshanba',
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
];

export function formatUzbekReadableDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${y}-yil ${d}-${UZBEK_MONTHS_LOWER[m - 1]}, ${UZBEK_WEEKDAYS_FULL[dt.getUTCDay()]}`;
}

export const LETTER_PARAGRAPHS = [
  'Assalomu alaykum, Muslima.',
  'Bu kichik taklifnomani faqat siz uchun tayyorladim. Qishning sokin kunlarida siz bilan birga vaqt o‘tkazish, suhbatlashish va bir-birimizni yaqinroq bilish istagi paydo bo‘ldi.',
  'Sizni shoshirmayman va hech narsaga majburlamayman. Shunchaki joy, sana va vaqtni o‘zingizga qulay qilib tanlashingizni xohlayman.',
  'Agar rozi bo‘lsangiz, keyingi sahifalarda uchrashuvimizni birgalikda rejalashtiramiz.',
  'Hurmat bilan.',
];

export const OUTFIT_PERSONAL_MESSAGE =
  'Nima kiysangiz ham, eng muhimi o‘zingizni qulay va erkin his qilishingiz. Shunchaki bir-birimizga mos kelishi uchun tanlovingizni bilmoqchiman.';

export const VENUE_OPTIONS: VenueOption[] = [
  {
    id: 'tashkent-city-park',
    name: 'Tashkent City Park',
    district: 'Shayxontohur tumani',
    address: 'Tashkent City, Furqat ko‘chasi, Toshkent',
    description: 'Qishki chiroqlar, sokin xiyobonlar va ko‘l bo‘yida sayr qilish uchun ajoyib joy.',
    imageUrl: '/src/assets/images/venue_tashkent_city_park_1796856192543.jpg',
    mapUrl: 'https://maps.google.com/?q=Tashkent+City+Park',
  },
  {
    id: 'tashkent-city-mall',
    name: 'Tashkent City Mall',
    district: 'Shayxontohur tumani',
    address: 'Furqat ko‘chasi 5, Toshkent',
    description: 'Iliq muhit, kafelar va kino — sovuq kunlar uchun qulay tanlov.',
    imageUrl: '/src/assets/images/venue_tashkent_city_mall_1796856191808.jpg',
    mapUrl: 'https://maps.google.com/?q=Tashkent+City+Mall',
  },
  {
    id: 'safia-cafe',
    name: 'Safia',
    district: 'Mirobod tumani',
    address: 'Amir Temur shoh ko‘chasi, Toshkent',
    description: 'Mazali desertlar va iliq choy bilan bemalol suhbatlashish uchun.',
    imageUrl: '/src/assets/images/venue_safia_cafe_1796856191300.jpg',
    mapUrl: 'https://maps.google.com/?q=Safia+Tashkent',
  },
  {
    id: 'cake-lab',
    name: 'Cake Lab',
    district: 'Yunusobod tumani',
    address: 'Amir Temur shoh ko‘chasi, Toshkent',
    description: 'Shinam interyer va ajoyib tortlar — sokin, samimiy uchrashuv uchun.',
    imageUrl: '/src/assets/images/venue_cake_lab_1796856191287.jpg',
    mapUrl: 'https://maps.google.com/?q=Cake+Lab+Tashkent',
  },
  {
    id: 'socials-cafe',
    name: 'Socials',
    district: 'Mirobod tumani',
    address: 'Shahrisabz ko‘chasi, Toshkent',
    description: 'Zamonaviy kafe, yaxshi qahva va yoqimli musiqa.',
    imageUrl: '/src/assets/images/venue_socials_cafe_1796856192813.jpg',
    mapUrl: 'https://maps.google.com/?q=Socials+Cafe+Tashkent',
  },
  {
    id: 'high-town-mall',
    name: 'High Town',
    district: 'Yakkasaroy tumani',
    address: 'Bobur ko‘chasi, Toshkent',
    description: 'Do‘konlar, kafelar va ko‘ngilochar maskanlar bir joyda.',
    imageUrl: '/src/assets/images/venue_high_town_mall_1796856192322.jpg',
    mapUrl: 'https://maps.google.com/?q=High+Town+Tashkent',
  },
];

export const OUTFIT_STYLES: StyleOption[] = [
  {
    id: 'elegant',
    name: 'Elegant',
    subtitle: 'Nafis va ko‘rkam',
    description: 'Ko‘ylak yoki klassik palto bilan nozik, bayramona ko‘rinish.',
    accentHex: '#DFC08A',
  },
  {
    id: 'casual-chic',
    name: 'Casual Chic',
    subtitle: 'Oddiy, lekin did bilan',
    description: 'Qulay kiyimlar, ammo puxta tanlangan detallar bilan.',
    accentHex: '#C9A6A0',
  },
  {
    id: 'old-money',
    name: 'Old Money',
    subtitle: 'Sokin hashamat',
    description: 'Trikotaj, klassik shim va vazmin ranglar uyg‘unligi.',
    accentHex: '#B9A27A',
  },
  {
    id: 'street-style',
    name: 'Street Style',
    subtitle: 'Erkin va zamonaviy',
    description: 'Oversize kurtka, krossovka va jasur kombinatsiyalar.',
    accentHex: '#8FA8C8',
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    subtitle: 'Bir rang — bir kayfiyat',
    description: 'Bitta rangning turli tuslaridan iborat minimalistik obraz.',
    accentHex: '#C7D3E8',
  },
  {
    id: 'winter-chic',
    name: 'Winter Chic',
    subtitle: 'Iliq va nafis',
    description: 'Mo‘ynali yoqa, sharf va issiq palto bilan qishki obraz.',
    accentHex: '#E6EBF5',
  },
  {
    id: 'classic',
    name: 'Classic',
    subtitle: 'Vaqt sinovidan o‘tgan',
    description: 'Oddiy, toza chiziqlar va an’anaviy uyg‘unlik.',
    accentHex: '#A7B4C9',
  },
  {
    id: 'sport-casual',
    name: 'Sport Casual',
    subtitle: 'Faol va qulay',
    description: 'Sport uslubidagi qulay kiyimlar — sayr uchun ideal.',
    accentHex: '#9FC5B8',
  },
];

export const OUTFIT_COLORS: ColorOption[] = [
  { id: 'black', name: 'Qora', englishName: 'Black', swatchHex: '#111318' },
  { id: 'white', name: 'Oq', englishName: 'White', swatchHex: '#F6F2EA', borderHex: '#DFC08A' },
  { id: 'beige', name: 'Bej', englishName: 'Beige', swatchHex: '#D8C3A5' },
  { id: 'brown', name: 'Jigarrang', englishName: 'Brown', swatchHex: '#6B4A35' },
  { id: 'gray', name: 'Kulrang', englishName: 'Gray', swatchHex: '#8A8F98' },
  { id: 'navy', name: 'To‘q ko‘k', englishName: 'Navy', swatchHex: '#1F2A44' },
  { id: 'burgundy', name: 'Bordo', englishName: 'Burgundy', swatchHex: '#6D1F2F' },
  { id: 'green', name: 'Yashil', englishName: 'Green', swatchHex: '#3F5A45' },
  {
    id: 'other',
    name: 'Boshqa',
    englishName: 'Other',
    swatchHex: 'conic-gradient(#DFC08A, #8FA8C8, #C9A6A0, #9FC5B8, #DFC08A)',
  },
];
