export interface CountryOption {
  code: string;
  flag: string;
  nameAr: string;
  nameEn: string;
}

export const COUNTRIES: CountryOption[] = [
  { code: 'SA', flag: '🇸🇦', nameAr: 'السعودية', nameEn: 'Saudi Arabia' },
  { code: 'EG', flag: '🇪🇬', nameAr: 'مصر', nameEn: 'Egypt' },
  { code: 'AE', flag: '🇦🇪', nameAr: 'الإمارات', nameEn: 'UAE' },
  { code: 'KW', flag: '🇰🇼', nameAr: 'الكويت', nameEn: 'Kuwait' },
  { code: 'QA', flag: '🇶🇦', nameAr: 'قطر', nameEn: 'Qatar' },
  { code: 'BH', flag: '🇧🇭', nameAr: 'البحرين', nameEn: 'Bahrain' },
  { code: 'OM', flag: '🇴🇲', nameAr: 'عُمان', nameEn: 'Oman' },
  { code: 'JO', flag: '🇯🇴', nameAr: 'الأردن', nameEn: 'Jordan' },
  { code: 'PS', flag: '🇵🇸', nameAr: 'فلسطين', nameEn: 'Palestine' },
  { code: 'IQ', flag: '🇮🇶', nameAr: 'العراق', nameEn: 'Iraq' },
  { code: 'LB', flag: '🇱🇧', nameAr: 'لبنان', nameEn: 'Lebanon' },
  { code: 'SY', flag: '🇸🇾', nameAr: 'سوريا', nameEn: 'Syria' },
  { code: 'YE', flag: '🇾🇪', nameAr: 'اليمن', nameEn: 'Yemen' },
  { code: 'MA', flag: '🇲🇦', nameAr: 'المغرب', nameEn: 'Morocco' },
  { code: 'DZ', flag: '🇩🇿', nameAr: 'الجزائر', nameEn: 'Algeria' },
  { code: 'TN', flag: '🇹🇳', nameAr: 'تونس', nameEn: 'Tunisia' },
  { code: 'LY', flag: '🇱🇾', nameAr: 'ليبيا', nameEn: 'Libya' },
  { code: 'SD', flag: '🇸🇩', nameAr: 'السودان', nameEn: 'Sudan' },
  { code: 'MR', flag: '🇲🇷', nameAr: 'موريتانيا', nameEn: 'Mauritania' },
  { code: 'SO', flag: '🇸🇴', nameAr: 'الصومال', nameEn: 'Somalia' },
  { code: 'TR', flag: '🇹🇷', nameAr: 'تركيا', nameEn: 'Turkey' },
  { code: 'GB', flag: '🇬🇧', nameAr: 'بريطانيا', nameEn: 'United Kingdom' },
  { code: 'US', flag: '🇺🇸', nameAr: 'أمريكا', nameEn: 'United States' },
  { code: 'FR', flag: '🇫🇷', nameAr: 'فرنسا', nameEn: 'France' },
  { code: 'DE', flag: '🇩🇪', nameAr: 'ألمانيا', nameEn: 'Germany' },
  { code: 'IN', flag: '🇮🇳', nameAr: 'الهند', nameEn: 'India' },
  { code: 'XX', flag: '🌍', nameAr: 'دولة أخرى', nameEn: 'Other' },
];

export function getCountryByCode(code?: string): CountryOption {
  const upper = (code || 'SA').toUpperCase();
  return COUNTRIES.find((c) => c.code === upper) || COUNTRIES[0];
}
