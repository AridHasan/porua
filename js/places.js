// The 8 divisions and 64 districts. A district's number is its place in this list and never changes.
const D = [
  ['বরিশাল', 'Barishal', 'বরগুনা/Barguna|বরিশাল/Barishal|ভোলা/Bhola|ঝালকাঠি/Jhalokathi|পটুয়াখালী/Patuakhali|পিরোজপুর/Pirojpur'],
  ['ঢাকা', 'Dhaka', 'ঢাকা/Dhaka|ফরিদপুর/Faridpur|গাজীপুর/Gazipur|গোপালগঞ্জ/Gopalganj|কিশোরগঞ্জ/Kishoreganj|মাদারীপুর/Madaripur|মানিকগঞ্জ/Manikganj|মুন্সিগঞ্জ/Munshiganj|নারায়ণগঞ্জ/Narayanganj|নরসিংদী/Narsingdi|রাজবাড়ী/Rajbari|শরীয়তপুর/Shariatpur|টাঙ্গাইল/Tangail'],
  ['চট্টগ্রাম', 'Chattogram', 'বান্দরবান/Bandarban|ব্রাহ্মণবাড়িয়া/Brahmanbaria|চাঁদপুর/Chandpur|চট্টগ্রাম/Chattogram|কুমিল্লা/Cumilla|কক্সবাজার/Cox’s Bazar|ফেনী/Feni|খাগড়াছড়ি/Khagrachhari|লক্ষ্মীপুর/Lakshmipur|নোয়াখালী/Noakhali|রাঙ্গামাটি/Rangamati'],
  ['খুলনা', 'Khulna', 'বাগেরহাট/Bagerhat|চুয়াডাঙ্গা/Chuadanga|যশোর/Jashore|ঝিনাইদহ/Jhenaidah|খুলনা/Khulna|কুষ্টিয়া/Kushtia|মাগুরা/Magura|মেহেরপুর/Meherpur|নড়াইল/Narail|সাতক্ষীরা/Satkhira'],
  ['ময়মনসিংহ', 'Mymensingh', 'জামালপুর/Jamalpur|ময়মনসিংহ/Mymensingh|নেত্রকোনা/Netrokona|শেরপুর/Sherpur'],
  ['রাজশাহী', 'Rajshahi', 'বগুড়া/Bogura|জয়পুরহাট/Joypurhat|নওগাঁ/Naogaon|নাটোর/Natore|চাঁপাইনবাবগঞ্জ/Chapainawabganj|পাবনা/Pabna|রাজশাহী/Rajshahi|সিরাজগঞ্জ/Sirajganj'],
  ['রংপুর', 'Rangpur', 'দিনাজপুর/Dinajpur|গাইবান্ধা/Gaibandha|কুড়িগ্রাম/Kurigram|লালমনিরহাট/Lalmonirhat|নীলফামারী/Nilphamari|পঞ্চগড়/Panchagarh|রংপুর/Rangpur|ঠাকুরগাঁও/Thakurgaon'],
  ['সিলেট', 'Sylhet', 'হবিগঞ্জ/Habiganj|মৌলভীবাজার/Moulvibazar|সুনামগঞ্জ/Sunamganj|সিলেট/Sylhet'],
];
let n = 0;
export const DIVISIONS = D.map(([bn, en, l]) => ({ t: [bn, en], ds: l.split('|').map(x => ({ n: ++n, t: x.split('/') })) }));
export const DISTRICTS = DIVISIONS.flatMap(v => v.ds);
export const district = n => DISTRICTS[n - 1]?.t || ['', ''];
export const divisionOf = n => DIVISIONS.findIndex(v => v.ds.some(d => d.n === +n));
