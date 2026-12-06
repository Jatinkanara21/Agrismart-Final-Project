export type UiLanguage = 'English' | 'Hindi' | 'Gujarati';

export interface UiDictionary {
  nav: {
    overview: string;
    crop: string;
    disease: string;
    yield: string;
    weather: string;
    agribot: string;
    decision: string;
    farms: string;
    signOut: string;
  };
  greeting: string;
  subtitle: string;
  buildPlanCta: string;
  manageFarmsCta: string;
  kpis: {
    activePlot: string;
    totalArea: string;
    soilNpk: string;
    weather: string;
  };
  sections: {
    fieldWeather: string;
    regionalAdvisories: string;
    fieldModules: string;
    recentActivities: string;
    savedHistory: string;
  };
  common: {
    acres: string;
    hectares: string;
    quintals: string;
    retry: string;
    loading: string;
  };
}

export const UI_TRANSLATIONS: Record<UiLanguage, UiDictionary> = {
  English: {
    nav: {
      overview: 'Field Home',
      crop: 'Crop Advisor',
      disease: 'Disease Scan',
      yield: 'Yield Forecast',
      weather: 'Weather & Alerts',
      agribot: 'AgriBot Chat',
      decision: 'Decision Engine',
      farms: 'Profile & Farms',
      signOut: 'Sign out',
    },
    greeting: 'Namaste',
    subtitle: 'Your daily field summary, weather alerts, and AI crop guidance',
    buildPlanCta: 'Build 7-Day Field Plan',
    manageFarmsCta: 'Manage Farms',
    kpis: {
      activePlot: 'Active Plot',
      totalArea: 'Total Cultivated Area',
      soilNpk: 'Soil NPK (kg/ha)',
      weather: 'Field Weather',
    },
    sections: {
      fieldWeather: 'Field Weather & Spray Window',
      regionalAdvisories: 'Agricultural Advisories',
      fieldModules: 'AI & Farm Modules',
      recentActivities: 'Recent Farm Activities',
      savedHistory: 'Saved Analysis & Scan History',
    },
    common: {
      acres: 'acres',
      hectares: 'ha',
      quintals: 'quintals',
      retry: 'Retry',
      loading: 'Loading...',
    },
  },
  Hindi: {
    nav: {
      overview: 'खेत डैशबोर्ड',
      crop: 'फसल सलाह',
      disease: 'रोग पहचान',
      yield: 'उपज अनुमान',
      weather: 'मौसम व अलर्ट',
      agribot: 'एग्रीबॉट चैट',
      decision: 'निर्णय इंजन',
      farms: 'प्रोफ़ाइल व खेत',
      signOut: 'लॉग आउट',
    },
    greeting: 'नमस्ते',
    subtitle: 'आपकी दैनिक खेत रिपोर्ट, मौसम चेतावनी और एआई फसल सलाह',
    buildPlanCta: '7-दिन की कार्य योजना बनाएं',
    manageFarmsCta: 'खेत प्रबंधित करें',
    kpis: {
      activePlot: 'सक्रिय खेत',
      totalArea: 'कुल कृषि क्षेत्र',
      soilNpk: 'मिट्टी NPK (किग्रा/हे.)',
      weather: 'खेत का मौसम',
    },
    sections: {
      fieldWeather: 'खेत मौसम व छिड़काव समय',
      regionalAdvisories: 'कृषि सलाह व अलर्ट',
      fieldModules: 'एआई और खेत मॉड्यूल',
      recentActivities: 'हाल की खेत गतिविधियाँ',
      savedHistory: 'सहेजे गए विश्लेषण व स्कैन',
    },
    common: {
      acres: 'एकड़',
      hectares: 'हेक्टेयर',
      quintals: 'क्विंटल',
      retry: 'पुनः प्रयास करें',
      loading: 'लोड हो रहा है...',
    },
  },
  Gujarati: {
    nav: {
      overview: 'ખેતર ડેશબોર્ડ',
      crop: 'પાક સલાહ',
      disease: 'રોગ ઓળખ',
      yield: 'ઉત્પાદન અંદાજ',
      weather: 'હવામાન અને ચેતવણી',
      agribot: 'એગ્રીબોટ ચેટ',
      decision: 'નિર્ણય એન્જિન',
      farms: 'પ્રોફાઇલ અને ખેતર',
      signOut: 'સાઇન આઉટ',
    },
    greeting: 'નમસ્તે',
    subtitle: 'તમારું દૈનિક ખેતર સારાંશ, હવામાન ચેતવણી અને AI પાક માર્ગદર્શન',
    buildPlanCta: '7-દિવસનું આયોજન બનાવો',
    manageFarmsCta: 'ખેતરો મેનેજ કરો',
    kpis: {
      activePlot: 'સક્રિય ખેતર',
      totalArea: 'કુલ ખેતીલાયક વિસ્તાર',
      soilNpk: 'જમીન NPK (કિગ્રા/હે.)',
      weather: 'ખેતરનું હવામાન',
    },
    sections: {
      fieldWeather: 'હવામાન અને છંટકાવ સમય',
      regionalAdvisories: 'કૃષિ સલાહ અને સૂચનાઓ',
      fieldModules: 'AI અને ખેતર મોડ્યુલ્સ',
      recentActivities: 'તાજેતરની ખેતર પ્રવૃત્તિઓ',
      savedHistory: 'સાચવેલ વિશ્લેષણ અને સ્કેન',
    },
    common: {
      acres: 'એકર',
      hectares: 'હેક્ટર',
      quintals: 'ક્વિન્ટલ',
      retry: 'ફરી પ્રયાસ કરો',
      loading: 'લોડ થઈ રહ્યું છે...',
    },
  },
};

export function normalizeUiLanguage(lang?: string): UiLanguage {
  if (lang === 'Hindi' || lang === 'Gujarati') return lang;
  return 'English';
}
