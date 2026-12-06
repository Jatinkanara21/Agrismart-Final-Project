export interface DistrictCoords {
  name: string;
  latitude: number;
  longitude: number;
}

export interface IndianStateEntry {
  state: string;
  districts: DistrictCoords[];
}

export const INDIAN_STATES_AND_DISTRICTS: IndianStateEntry[] = [
  {
    state: 'Gujarat',
    districts: [
      { name: 'Anand', latitude: 22.5645, longitude: 72.9289 },
      { name: 'Ahmedabad', latitude: 23.0225, longitude: 72.5714 },
      { name: 'Rajkot', latitude: 22.3039, longitude: 70.8022 },
      { name: 'Surat', latitude: 21.1702, longitude: 72.8311 },
      { name: 'Vadodara', latitude: 22.3072, longitude: 73.1812 },
      { name: 'Junagadh', latitude: 21.5222, longitude: 70.4579 },
      { name: 'Bhavnagar', latitude: 21.7645, longitude: 72.1519 },
      { name: 'Mehsana', latitude: 23.588, longitude: 72.3693 },
      { name: 'Banaskantha', latitude: 24.1724, longitude: 72.4346 },
      { name: 'Kheda', latitude: 22.7507, longitude: 72.6847 },
      { name: 'Amreli', latitude: 21.6015, longitude: 71.2204 },
    ],
  },
  {
    state: 'Punjab',
    districts: [
      { name: 'Ludhiana', latitude: 30.901, longitude: 75.8573 },
      { name: 'Amritsar', latitude: 31.634, longitude: 74.8723 },
      { name: 'Patiala', latitude: 30.3398, longitude: 76.3869 },
      { name: 'Jalandhar', latitude: 31.326, longitude: 75.5762 },
      { name: 'Bathinda', latitude: 30.211, longitude: 74.9455 },
      { name: 'Sangrur', latitude: 30.2458, longitude: 75.8421 },
      { name: 'Moga', latitude: 30.8165, longitude: 75.1717 },
    ],
  },
  {
    state: 'Haryana',
    districts: [
      { name: 'Karnal', latitude: 29.6857, longitude: 76.9905 },
      { name: 'Hisar', latitude: 29.1492, longitude: 75.7217 },
      { name: 'Kurukshetra', latitude: 29.9695, longitude: 76.8783 },
      { name: 'Sirsa', latitude: 29.5349, longitude: 75.029 },
      { name: 'Rohtak', latitude: 28.8955, longitude: 76.6066 },
      { name: 'Ambala', latitude: 30.3782, longitude: 76.7767 },
    ],
  },
  {
    state: 'Maharashtra',
    districts: [
      { name: 'Nashik', latitude: 19.9975, longitude: 73.7898 },
      { name: 'Pune', latitude: 18.5204, longitude: 73.8567 },
      { name: 'Nagpur', latitude: 21.1458, longitude: 79.0882 },
      { name: 'Kolhapur', latitude: 16.705, longitude: 74.2433 },
      { name: 'Ahmednagar', latitude: 19.0948, longitude: 74.748 },
      { name: 'Solapur', latitude: 17.6599, longitude: 75.9064 },
      { name: 'Aurangabad', latitude: 19.8762, longitude: 75.3433 },
      { name: 'Jalgaon', latitude: 21.0077, longitude: 75.5626 },
    ],
  },
  {
    state: 'Madhya Pradesh',
    districts: [
      { name: 'Indore', latitude: 22.7196, longitude: 75.8577 },
      { name: 'Bhopal', latitude: 23.2599, longitude: 77.4126 },
      { name: 'Ujjain', latitude: 23.1765, longitude: 75.7885 },
      { name: 'Jabalpur', latitude: 23.1815, longitude: 79.9864 },
      { name: 'Sehore', latitude: 23.203, longitude: 77.0844 },
      { name: 'Dewas', latitude: 22.9676, longitude: 76.0534 },
    ],
  },
  {
    state: 'Uttar Pradesh',
    districts: [
      { name: 'Lucknow', latitude: 26.8467, longitude: 80.9462 },
      { name: 'Meerut', latitude: 28.9845, longitude: 77.7064 },
      { name: 'Varanasi', latitude: 25.3176, longitude: 82.9739 },
      { name: 'Agra', latitude: 27.1767, longitude: 78.0081 },
      { name: 'Bareilly', latitude: 28.367, longitude: 79.4304 },
      { name: 'Gorakhpur', latitude: 26.7606, longitude: 83.3732 },
    ],
  },
  {
    state: 'Rajasthan',
    districts: [
      { name: 'Jaipur', latitude: 26.9124, longitude: 75.7873 },
      { name: 'Kota', latitude: 25.2138, longitude: 75.8648 },
      { name: 'Sri Ganganagar', latitude: 29.9038, longitude: 73.8772 },
      { name: 'Jodhpur', latitude: 26.2389, longitude: 73.0243 },
      { name: 'Bikaner', latitude: 28.0229, longitude: 73.3119 },
      { name: 'Udaipur', latitude: 24.5854, longitude: 73.7125 },
    ],
  },
  {
    state: 'Tamil Nadu',
    districts: [
      { name: 'Thanjavur', latitude: 10.787, longitude: 79.1378 },
      { name: 'Coimbatore', latitude: 11.0168, longitude: 76.9558 },
      { name: 'Madurai', latitude: 9.9252, longitude: 78.1198 },
      { name: 'Erode', latitude: 11.341, longitude: 77.7172 },
      { name: 'Tiruchirappalli', latitude: 10.7905, longitude: 78.7047 },
    ],
  },
  {
    state: 'Andhra Pradesh',
    districts: [
      { name: 'Guntur', latitude: 16.3067, longitude: 80.4365 },
      { name: 'Vijayawada', latitude: 16.5062, longitude: 80.648 },
      { name: 'Kurnool', latitude: 15.8281, longitude: 78.0373 },
      { name: 'Anantapur', latitude: 14.6819, longitude: 77.6006 },
      { name: 'East Godavari', latitude: 17.0005, longitude: 81.804 },
    ],
  },
  {
    state: 'Telangana',
    districts: [
      { name: 'Warangal', latitude: 17.9689, longitude: 79.5941 },
      { name: 'Nizamabad', latitude: 18.6725, longitude: 78.0941 },
      { name: 'Karimnagar', latitude: 18.4386, longitude: 79.1288 },
      { name: 'Khammam', latitude: 17.2473, longitude: 80.1514 },
    ],
  },
  {
    state: 'Karnataka',
    districts: [
      { name: 'Belagavi', latitude: 15.8497, longitude: 74.4977 },
      { name: 'Mysuru', latitude: 12.2958, longitude: 76.6394 },
      { name: 'Dharwad', latitude: 15.4589, longitude: 75.0078 },
      { name: 'Mandya', latitude: 12.5218, longitude: 76.8951 },
      { name: 'Raichur', latitude: 16.2076, longitude: 77.3463 },
    ],
  },
  {
    state: 'Bihar',
    districts: [
      { name: 'Patna', latitude: 25.5941, longitude: 85.1376 },
      { name: 'Muzaffarpur', latitude: 26.1209, longitude: 85.3647 },
      { name: 'Bhagalpur', latitude: 25.2425, longitude: 86.9842 },
      { name: 'Purnia', latitude: 25.7771, longitude: 87.4753 },
    ],
  },
  {
    state: 'West Bengal',
    districts: [
      { name: 'Bardhaman', latitude: 23.2324, longitude: 87.8615 },
      { name: 'Hooghly', latitude: 22.8963, longitude: 88.2461 },
      { name: 'Nadia', latitude: 23.471, longitude: 88.5565 },
      { name: 'Murshidabad', latitude: 24.1759, longitude: 88.2802 },
    ],
  },
  {
    state: 'Odisha',
    districts: [
      { name: 'Cuttack', latitude: 20.4625, longitude: 85.883 },
      { name: 'Sambalpur', latitude: 21.4669, longitude: 83.9812 },
      { name: 'Bargarh', latitude: 21.335, longitude: 83.6213 },
    ],
  },
  {
    state: 'Kerala',
    districts: [
      { name: 'Palakkad', latitude: 10.7867, longitude: 76.6548 },
      { name: 'Thrissur', latitude: 10.5276, longitude: 76.2144 },
      { name: 'Wayanad', latitude: 11.6854, longitude: 76.132 },
    ],
  },
];

export function getDistrictsForState(stateName: string): DistrictCoords[] {
  const found = INDIAN_STATES_AND_DISTRICTS.find(
    (s) => s.state.toLowerCase() === stateName.trim().toLowerCase()
  );
  return found ? found.districts : [];
}

export function findDistrictCoordinates(
  stateName: string,
  districtName: string
): DistrictCoords | null {
  const districts = getDistrictsForState(stateName);
  return (
    districts.find((d) => d.name.toLowerCase() === districtName.trim().toLowerCase()) || null
  );
}

export function acresToHectares(acres: number): number {
  if (!Number.isFinite(acres) || acres <= 0) return 0;
  return Number((acres * 0.404686).toFixed(2));
}
