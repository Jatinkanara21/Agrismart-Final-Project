import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ClipboardList,
  MapPin,
  Pencil,
  Plus,
  Tractor,
  Trash2,
  User,
} from 'lucide-react';
import { useAgri } from '../../context/AgriContext';
import { apiClient } from '../../lib/apiClient';
import {
  acresToHectares,
  findDistrictCoordinates,
  getDistrictsForState,
  INDIAN_STATES_AND_DISTRICTS,
} from '../../data/indianLocations';
import { generateSafeId, validateFarmInput } from '../../utils/agronomy';
import { EmptyState, ErrorAlert } from '../SourceNotice';
import type {
  CroppingSeason,
  FarmActivityType,
  FarmPlot,
  HarvestRecord,
  IrrigationType,
  PreferredLanguage,
  SoilType,
} from '../../types/agrismart';

const SOIL_TYPES: SoilType[] = [
  'Alluvial',
  'Black Cotton',
  'Red Loam',
  'Sandy Loam',
  'Clay Loam',
  'Laterite',
];

const IRRIGATION_TYPES: IrrigationType[] = [
  'Canal',
  'Borewell / Tubewell',
  'Drip Irrigation',
  'Sprinkler',
  'Rainfed Only',
];

const LANGUAGES: PreferredLanguage[] = [
  'English',
  'Hindi',
  'Gujarati',
  'Marathi',
  'Punjabi',
  'Tamil',
  'Telugu',
];

const ACTIVITY_TYPES: { value: FarmActivityType; label: string }[] = [
  { value: 'sowing', label: 'Sowing / Planting' },
  { value: 'irrigation', label: 'Irrigation' },
  { value: 'fertilizer', label: 'Fertilizer Application' },
  { value: 'spraying', label: 'Pest / Disease Spraying' },
  { value: 'soil_test', label: 'Soil Test Record' },
  { value: 'harvest', label: 'Harvest Record' },
  { value: 'observation', label: 'Field Observation' },
];

const BLANK_FARM = {
  name: '',
  district: 'Anand',
  state: 'Gujarat',
  latitude: '22.5645',
  longitude: '72.9289',
  areaAcres: '2.5',
  soilType: 'Alluvial' as SoilType,
  irrigationType: 'Canal' as IrrigationType,
  season: 'Kharif' as CroppingSeason,
  currentCrop: '',
  sowingDate: '',
  expectedHarvestDate: '',
  soilTestDate: '',
  soilTestLab: '',
  lastIrrigationDate: '',
  lastFertilizerNote: '',
  nitrogen: '75',
  phosphorus: '38',
  potassium: '48',
  soilPh: '7.0',
};

export function FarmManagementModule() {
  const {
    user,
    farms,
    activeFarm,
    setActiveFarmId,
    farmActivities,
    updateProfile,
    createFarm,
    updateFarm,
    deleteFarm,
    saveFarmActivity,
    deleteFarmActivity,
  } = useAgri();

  // Profile State
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [stateName, setStateName] = useState(user?.state || 'Gujarat');
  const [district, setDistrict] = useState(user?.district || 'Anand');
  const [village, setVillage] = useState(user?.village || '');
  const [language, setLanguage] = useState<PreferredLanguage>(
    user?.preferredLanguage || 'English'
  );
  const [experience, setExperience] = useState(String(user?.farmingExperienceYears ?? 10));
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Farm CRUD State
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [farmForm, setFarmForm] = useState(BLANK_FARM);
  const [farmErrors, setFarmErrors] = useState<Record<string, string>>({});
  const [farmSaving, setFarmSaving] = useState(false);
  const [farmApiError, setFarmApiError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [confirmDeleteFarmId, setConfirmDeleteFarmId] = useState<string | null>(null);

  // Activity Log Form
  const [actType, setActType] = useState<FarmActivityType>('irrigation');
  const [actDate, setActDate] = useState(new Date().toISOString().slice(0, 10));
  const [actSummary, setActSummary] = useState('');
  const [actQuantity, setActQuantity] = useState('');
  const [actCostInr, setActCostInr] = useState('');
  const [actSaving, setActSaving] = useState(false);
  const [actError, setActError] = useState<string | null>(null);

  // Previous Harvest Record Form
  const [harvCrop, setHarvCrop] = useState('Basmati Paddy (Rice)');
  const [harvSeason, setHarvSeason] = useState<CroppingSeason>('Kharif');
  const [harvYear, setHarvYear] = useState(String(new Date().getFullYear() - 1));
  const [harvQpa, setHarvQpa] = useState('');
  const [harvSaving, setHarvSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setPhone(user.phone || '');
    setStateName(user.state);
    setDistrict(user.district);
    setVillage(user.village || '');
    setLanguage(user.preferredLanguage || 'English');
    setExperience(String(user.farmingExperienceYears ?? 0));
  }, [user?.uid]);

  const farmDistrictOptions = getDistrictsForState(farmForm.state);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    if (displayName.trim().length < 2) {
      setProfileError('Please enter your full name.');
      return;
    }
    setProfileSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        state: stateName.trim() || 'Gujarat',
        district: district.trim() || 'Anand',
        village: village.trim(),
        preferredLanguage: language,
        farmingExperienceYears: Number(experience) || 0,
      });
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const openNewFarmForm = () => {
    setEditingFarmId(null);
    const defaultState = user?.state || 'Gujarat';
    const defaultDistrict = user?.district || 'Anand';
    const coords = findDistrictCoordinates(defaultState, defaultDistrict);
    setFarmForm({
      ...BLANK_FARM,
      district: defaultDistrict,
      state: defaultState,
      latitude: coords ? String(coords.latitude) : BLANK_FARM.latitude,
      longitude: coords ? String(coords.longitude) : BLANK_FARM.longitude,
    });
    setFarmErrors({});
    setFarmApiError(null);
    setFormOpen(true);
  };

  const openEditFarmForm = (farm: FarmPlot) => {
    setEditingFarmId(farm.id);
    setFarmForm({
      name: farm.name,
      district: farm.district,
      state: farm.state,
      latitude: String(farm.latitude),
      longitude: String(farm.longitude),
      areaAcres: String(farm.areaAcres),
      soilType: farm.soilType,
      irrigationType: farm.irrigationType,
      season: farm.season,
      currentCrop: farm.currentCrop || '',
      sowingDate: farm.sowingDate || '',
      expectedHarvestDate: farm.expectedHarvestDate || '',
      soilTestDate: farm.soilTestDate || '',
      soilTestLab: farm.soilTestLab || '',
      lastIrrigationDate: farm.lastIrrigationDate || '',
      lastFertilizerNote: farm.lastFertilizerNote || '',
      nitrogen: String(farm.nitrogen),
      phosphorus: String(farm.phosphorus),
      potassium: String(farm.potassium),
      soilPh: String(farm.soilPh),
    });
    setFarmErrors({});
    setFarmApiError(null);
    setFormOpen(true);
  };

  const handleFarmStateChange = (newState: string) => {
    const list = getDistrictsForState(newState);
    const first = list[0];
    setFarmForm((prev) => ({
      ...prev,
      state: newState,
      district: first ? first.name : prev.district,
      latitude: first ? String(first.latitude) : prev.latitude,
      longitude: first ? String(first.longitude) : prev.longitude,
    }));
  };

  const handleFarmDistrictChange = (newDistrict: string) => {
    const coords = findDistrictCoordinates(farmForm.state, newDistrict);
    setFarmForm((prev) => ({
      ...prev,
      district: newDistrict,
      ...(coords
        ? { latitude: String(coords.latitude), longitude: String(coords.longitude) }
        : {}),
    }));
  };

  const lookupDistrictCoordinates = async () => {
    const q = `${farmForm.district} ${farmForm.state}`.trim();
    if (q.length < 2) return;
    setLocating(true);
    try {
      const res = await apiClient.geocode(q);
      if (res.results[0]) {
        setFarmForm((prev) => ({
          ...prev,
          latitude: String(res.results[0].latitude),
          longitude: String(res.results[0].longitude),
        }));
      }
    } finally {
      setLocating(false);
    }
  };

  const handleSaveFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFarmApiError(null);

    const payload = {
      name: farmForm.name.trim(),
      district: farmForm.district.trim(),
      state: farmForm.state.trim(),
      latitude: Number(farmForm.latitude),
      longitude: Number(farmForm.longitude),
      areaAcres: Number(farmForm.areaAcres),
      soilType: farmForm.soilType,
      irrigationType: farmForm.irrigationType,
      season: farmForm.season,
      currentCrop: farmForm.currentCrop.trim(),
      sowingDate: farmForm.sowingDate.trim() || undefined,
      expectedHarvestDate: farmForm.expectedHarvestDate.trim() || undefined,
      soilTestDate: farmForm.soilTestDate.trim() || undefined,
      soilTestLab: farmForm.soilTestLab.trim() || undefined,
      lastIrrigationDate: farmForm.lastIrrigationDate.trim() || undefined,
      lastFertilizerNote: farmForm.lastFertilizerNote.trim() || undefined,
      nitrogen: Number(farmForm.nitrogen),
      phosphorus: Number(farmForm.phosphorus),
      potassium: Number(farmForm.potassium),
      soilPh: Number(farmForm.soilPh),
    };

    const check = validateFarmInput(payload);
    if (!check.valid) {
      setFarmErrors(check.errors);
      return;
    }
    setFarmErrors({});
    setFarmSaving(true);

    try {
      if (editingFarmId) {
        await updateFarm(editingFarmId, payload);
      } else {
        await createFarm(payload);
      }
      setFormOpen(false);
      setEditingFarmId(null);
    } catch (err) {
      setFarmApiError(err instanceof Error ? err.message : 'Unable to save farm plot.');
    } finally {
      setFarmSaving(false);
    }
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setActError(null);
    if (!activeFarm) {
      setActError('Select or create a farm plot first.');
      return;
    }
    if (actSummary.trim().length < 2) {
      setActError('Please describe the farming activity (e.g., Applied 45 kg Urea per acre).');
      return;
    }

    setActSaving(true);
    try {
      const costNum = actCostInr.trim() ? Number(actCostInr) : undefined;
      await saveFarmActivity({
        farmId: activeFarm.id,
        farmName: activeFarm.name,
        activityType: actType,
        date: actDate,
        cropName: activeFarm.currentCrop || undefined,
        summary: actSummary.trim(),
        quantityNote: actQuantity.trim() || undefined,
        costInr: costNum !== undefined && Number.isFinite(costNum) && costNum >= 0 ? costNum : undefined,
      });

      if (actType === 'irrigation') {
        await updateFarm(activeFarm.id, { lastIrrigationDate: actDate });
      } else if (actType === 'fertilizer') {
        await updateFarm(activeFarm.id, { lastFertilizerNote: `${actDate}: ${actSummary.trim().slice(0, 120)}` });
      }

      setActSummary('');
      setActQuantity('');
      setActCostInr('');
    } catch (err) {
      setActError(err instanceof Error ? err.message : 'Unable to save activity log.');
    } finally {
      setActSaving(false);
    }
  };

  const handleAddPreviousHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm) return;
    const qpa = Number(harvQpa);
    if (!Number.isFinite(qpa) || qpa <= 0) return;
    setHarvSaving(true);
    try {
      const entry: HarvestRecord = {
        id: generateSafeId('harv'),
        cropName: harvCrop.trim() || activeFarm.currentCrop || 'Crop',
        season: harvSeason,
        year: Number(harvYear) || new Date().getFullYear() - 1,
        actualQuintalsPerAcre: Number(qpa.toFixed(1)),
        totalQuintals: Number((qpa * activeFarm.areaAcres).toFixed(1)),
      };
      const existing = activeFarm.previousHarvests || [];
      await updateFarm(activeFarm.id, {
        previousHarvests: [entry, ...existing].slice(0, 15),
      });
      setHarvQpa('');
    } finally {
      setHarvSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#17211A]">
            Farm Management &amp; Farmer Profile
          </h2>
          <p className="text-sm text-[#526157] mt-1">
            Manage farm plots, soil test records, sowing/harvest dates, irrigation &amp; fertilizer
            logs, and past harvest records.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewFarmForm}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Farm Plot
        </button>
      </div>

      {/* Add / Edit Farm Plot Card */}
      {formOpen && (
        <form
          onSubmit={handleSaveFarm}
          noValidate
          className="bg-white border-2 border-[#166534] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#17211A]">
              {editingFarmId ? 'Edit Farm Plot' : 'Register New Farm Plot'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[#526157] hover:bg-[#F5F8F3]"
            >
              Cancel
            </button>
          </div>

          {farmApiError && <ErrorAlert message={farmApiError} />}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="farm-name" className="block text-xs font-semibold text-[#17211A] mb-1">
                Plot Name
              </label>
              <input
                id="farm-name"
                type="text"
                value={farmForm.name}
                onChange={(e) => setFarmForm({ ...farmForm, name: e.target.value })}
                placeholder="e.g. South Canal Plot"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
              {farmErrors.name && <p className="text-xs text-[#DC2626] mt-1">{farmErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="farm-state" className="block text-xs font-semibold text-[#17211A] mb-1">
                State
              </label>
              <select
                id="farm-state"
                value={farmForm.state}
                onChange={(e) => handleFarmStateChange(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
              >
                {INDIAN_STATES_AND_DISTRICTS.map((s) => (
                  <option key={s.state} value={s.state}>
                    {s.state}
                  </option>
                ))}
                {!INDIAN_STATES_AND_DISTRICTS.some((s) => s.state === farmForm.state) && (
                  <option value={farmForm.state}>{farmForm.state}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="farm-district" className="block text-xs font-semibold text-[#17211A] mb-1">
                District / Taluka
              </label>
              {farmDistrictOptions.length > 0 ? (
                <select
                  id="farm-district"
                  value={farmForm.district}
                  onChange={(e) => handleFarmDistrictChange(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
                >
                  {farmDistrictOptions.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                  {!farmDistrictOptions.some((d) => d.name === farmForm.district) && (
                    <option value={farmForm.district}>{farmForm.district}</option>
                  )}
                </select>
              ) : (
                <input
                  id="farm-district"
                  type="text"
                  value={farmForm.district}
                  onChange={(e) => setFarmForm({ ...farmForm, district: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
                />
              )}
              {farmErrors.district && <p className="text-xs text-[#DC2626] mt-1">{farmErrors.district}</p>}
            </div>

            <div>
              <label htmlFor="farm-acres" className="block text-xs font-semibold text-[#17211A] mb-1">
                Area (acres · {acresToHectares(Number(farmForm.areaAcres))} ha)
              </label>
              <input
                id="farm-acres"
                type="number"
                step="0.1"
                value={farmForm.areaAcres}
                onChange={(e) => setFarmForm({ ...farmForm, areaAcres: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
              {farmErrors.areaAcres && <p className="text-xs text-[#DC2626] mt-1">{farmErrors.areaAcres}</p>}
            </div>

            <div>
              <label htmlFor="farm-soil" className="block text-xs font-semibold text-[#17211A] mb-1">
                Soil Type
              </label>
              <select
                id="farm-soil"
                value={farmForm.soilType}
                onChange={(e) => setFarmForm({ ...farmForm, soilType: e.target.value as SoilType })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="farm-irrigation" className="block text-xs font-semibold text-[#17211A] mb-1">
                Irrigation
              </label>
              <select
                id="farm-irrigation"
                value={farmForm.irrigationType}
                onChange={(e) =>
                  setFarmForm({ ...farmForm, irrigationType: e.target.value as IrrigationType })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
              >
                {IRRIGATION_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="farm-season" className="block text-xs font-semibold text-[#17211A] mb-1">
                Active Season
              </label>
              <select
                id="farm-season"
                value={farmForm.season}
                onChange={(e) =>
                  setFarmForm({ ...farmForm, season: e.target.value as CroppingSeason })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
              >
                <option value="Kharif">Kharif</option>
                <option value="Rabi">Rabi</option>
                <option value="Zaid">Zaid</option>
              </select>
            </div>

            <div>
              <label htmlFor="farm-crop" className="block text-xs font-semibold text-[#17211A] mb-1">
                Current Crop
              </label>
              <input
                id="farm-crop"
                type="text"
                value={farmForm.currentCrop}
                onChange={(e) => setFarmForm({ ...farmForm, currentCrop: e.target.value })}
                placeholder="e.g. Bt Cotton, Wheat"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>

            <div>
              <label htmlFor="farm-ph" className="block text-xs font-semibold text-[#17211A] mb-1">
                Soil pH
              </label>
              <input
                id="farm-ph"
                type="number"
                step="0.1"
                value={farmForm.soilPh}
                onChange={(e) => setFarmForm({ ...farmForm, soilPh: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
              {farmErrors.soilPh && <p className="text-xs text-[#DC2626] mt-1">{farmErrors.soilPh}</p>}
            </div>

            <div>
              <label htmlFor="farm-n" className="block text-xs font-semibold text-[#17211A] mb-1">
                Nitrogen (kg/ha)
              </label>
              <input
                id="farm-n"
                type="number"
                value={farmForm.nitrogen}
                onChange={(e) => setFarmForm({ ...farmForm, nitrogen: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>

            <div>
              <label htmlFor="farm-p" className="block text-xs font-semibold text-[#17211A] mb-1">
                Phosphorus (kg/ha)
              </label>
              <input
                id="farm-p"
                type="number"
                value={farmForm.phosphorus}
                onChange={(e) => setFarmForm({ ...farmForm, phosphorus: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>

            <div>
              <label htmlFor="farm-k" className="block text-xs font-semibold text-[#17211A] mb-1">
                Potassium (kg/ha)
              </label>
              <input
                id="farm-k"
                type="number"
                value={farmForm.potassium}
                onChange={(e) => setFarmForm({ ...farmForm, potassium: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>

            <div>
              <label htmlFor="farm-sowing-date" className="block text-xs font-semibold text-[#17211A] mb-1">
                Sowing Date
              </label>
              <input
                id="farm-sowing-date"
                type="date"
                value={farmForm.sowingDate}
                onChange={(e) => setFarmForm({ ...farmForm, sowingDate: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm"
              />
            </div>

            <div>
              <label htmlFor="farm-harvest-date" className="block text-xs font-semibold text-[#17211A] mb-1">
                Expected Harvest Date
              </label>
              <input
                id="farm-harvest-date"
                type="date"
                value={farmForm.expectedHarvestDate}
                onChange={(e) => setFarmForm({ ...farmForm, expectedHarvestDate: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm"
              />
            </div>

            <div>
              <label htmlFor="farm-soil-lab" className="block text-xs font-semibold text-[#17211A] mb-1">
                Soil Test Lab / Date
              </label>
              <input
                id="farm-soil-lab"
                type="text"
                value={farmForm.soilTestLab}
                onChange={(e) => setFarmForm({ ...farmForm, soilTestLab: e.target.value })}
                placeholder="e.g. KVK Anand Lab (2026)"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-[#E9EFE6]">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label htmlFor="farm-lat" className="block text-[11px] font-semibold text-[#526157]">
                  Latitude
                </label>
                <input
                  id="farm-lat"
                  type="number"
                  step="0.0001"
                  value={farmForm.latitude}
                  onChange={(e) => setFarmForm({ ...farmForm, latitude: e.target.value })}
                  className="w-28 min-h-[38px] px-2.5 rounded-lg border border-[#D7E2D2] font-mono tabular-nums text-xs"
                />
              </div>
              <div>
                <label htmlFor="farm-lon" className="block text-[11px] font-semibold text-[#526157]">
                  Longitude
                </label>
                <input
                  id="farm-lon"
                  type="number"
                  step="0.0001"
                  value={farmForm.longitude}
                  onChange={(e) => setFarmForm({ ...farmForm, longitude: e.target.value })}
                  className="w-28 min-h-[38px] px-2.5 rounded-lg border border-[#D7E2D2] font-mono tabular-nums text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => void lookupDistrictCoordinates()}
                disabled={locating}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D7E2D2] bg-[#F5F8F3] text-xs font-semibold text-[#14532D] hover:border-[#166534] inline-flex items-center gap-1.5 mt-4"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {locating ? 'Looking up...' : 'Lookup GPS via Open-Meteo'}
              </button>
            </div>

            <button
              type="submit"
              disabled={farmSaving}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors disabled:opacity-60"
            >
              {farmSaving ? 'Saving plot...' : editingFarmId ? 'Update Plot' : 'Save Farm Plot'}
            </button>
          </div>
        </form>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Registered Farm Plots List */}
        <section className="lg:col-span-7 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#17211A]">
            Your Registered Plots ({farms.length})
          </h3>

          {farms.length === 0 ? (
            <EmptyState
              title="No farm plots registered yet"
              description="Add your first farm plot with acreage and soil NPK values to unlock personalized crop advice and local weather."
              actionLabel="Add First Farm Plot"
              onAction={openNewFarmForm}
            />
          ) : (
            <div className="space-y-3">
              {farms.map((farm) => {
                const isSelected = activeFarm?.id === farm.id;
                return (
                  <article
                    key={farm.id}
                    className={`bg-white rounded-2xl border p-5 space-y-3 transition-colors ${
                      isSelected ? 'border-[#166534]' : 'border-[#D7E2D2]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#526157]">
                          <Tractor className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                          <span>
                            {farm.district}, {farm.state}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{farm.season}</span>
                          {isSelected && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#166534]">Active Plot</span>
                            </>
                          )}
                        </div>
                        <h4 className="font-display text-lg font-bold text-[#17211A] mt-0.5">
                          {farm.name}
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-base font-semibold text-[#166534]">
                          {farm.areaAcres} ac
                        </p>
                        <p className="font-mono text-[11px] text-[#526157]">
                          {acresToHectares(farm.areaAcres)} ha
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2.5 border-y border-[#E9EFE6] text-xs">
                      <div>
                        <span className="text-[#526157]">Soil</span>
                        <p className="font-semibold text-[#17211A]">{farm.soilType}</p>
                      </div>
                      <div>
                        <span className="text-[#526157]">Irrigation</span>
                        <p className="font-semibold text-[#17211A]">{farm.irrigationType}</p>
                      </div>
                      <div>
                        <span className="text-[#526157]">NPK (kg/ha)</span>
                        <p className="font-mono tabular-nums font-semibold text-[#17211A]">
                          {farm.nitrogen}-{farm.phosphorus}-{farm.potassium}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#526157]">pH / Crop</span>
                        <p className="font-mono tabular-nums font-semibold text-[#17211A] truncate">
                          {farm.soilPh} · {farm.currentCrop || 'Open'}
                        </p>
                      </div>
                    </div>

                    {(farm.sowingDate || farm.expectedHarvestDate || farm.soilTestLab || farm.lastIrrigationDate) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#526157]">
                        {farm.sowingDate && <span>Sown: {farm.sowingDate}</span>}
                        {farm.expectedHarvestDate && <span>Est. Harvest: {farm.expectedHarvestDate}</span>}
                        {farm.soilTestLab && <span>Soil Lab: {farm.soilTestLab}</span>}
                        {farm.lastIrrigationDate && <span>Last Irrigation: {farm.lastIrrigationDate}</span>}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {!isSelected ? (
                        <button
                          type="button"
                          onClick={() => setActiveFarmId(farm.id)}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#DCFCE7] text-[#14532D] text-xs font-semibold hover:bg-[#BBF7D0] transition-colors"
                        >
                          Set as Active Plot
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-[#166534]">
                          Used across Weather, Crop, Yield &amp; Decision tools
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditFarmForm(farm)}
                          aria-label={`Edit ${farm.name}`}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D7E2D2] text-xs font-semibold text-[#17211A] hover:border-[#166534] inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        {farms.length > 1 &&
                          (confirmDeleteFarmId === farm.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteFarm(farm.id);
                                  setConfirmDeleteFarmId(null);
                                }}
                                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFarmId(null)}
                                className="min-h-[36px] px-2 py-1 rounded-lg border border-[#D7E2D2] text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFarmId(farm.id)}
                              aria-label={`Delete ${farm.name}`}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D7E2D2] text-xs font-semibold text-[#526157] hover:text-[#DC2626] hover:border-red-200 inline-flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Previous Harvest Records & Activity Log for Active Farm */}
          {activeFarm && (
            <div className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#17211A] flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[#166534]" aria-hidden="true" />
                  Activity &amp; Harvest Records — {activeFarm.name}
                </h3>
                <p className="text-xs text-[#526157]">
                  Log irrigation, fertilizer, spraying, sowing, and past harvest records
                </p>
              </div>

              <form onSubmit={handleLogActivity} className="rounded-2xl bg-[#F5F8F3] border border-[#D7E2D2] p-4 space-y-3">
                <p className="text-xs font-bold text-[#14532D]">Log Farming Activity</p>
                {actError && <ErrorAlert message={actError} />}
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <select
                    aria-label="Activity type"
                    value={actType}
                    onChange={(e) => setActType(e.target.value as FarmActivityType)}
                    className="min-h-[40px] px-2.5 rounded-xl border border-[#D7E2D2] bg-white text-xs font-medium"
                  >
                    {ACTIVITY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Activity date"
                    type="date"
                    value={actDate}
                    onChange={(e) => setActDate(e.target.value)}
                    className="min-h-[40px] px-2.5 rounded-xl border border-[#D7E2D2] bg-white text-xs"
                  />
                  <input
                    aria-label="Cost in INR"
                    type="number"
                    min={0}
                    placeholder="Cost ₹ (optional)"
                    value={actCostInr}
                    onChange={(e) => setActCostInr(e.target.value)}
                    className="min-h-[40px] px-2.5 rounded-xl border border-[#D7E2D2] bg-white text-xs font-mono"
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <input
                    aria-label="Activity summary"
                    type="text"
                    placeholder="e.g. Applied 1 bag neem-coated Urea"
                    value={actSummary}
                    onChange={(e) => setActSummary(e.target.value)}
                    className="sm:col-span-2 min-h-[40px] px-3 rounded-xl border border-[#D7E2D2] bg-white text-xs"
                  />
                  <button
                    type="submit"
                    disabled={actSaving}
                    className="min-h-[40px] px-4 rounded-xl bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532D] disabled:opacity-60"
                  >
                    {actSaving ? 'Saving...' : 'Add Activity Log'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {farmActivities.length === 0 ? (
                  <p className="text-xs text-[#526157]">No farming activities logged yet.</p>
                ) : (
                  <div className="divide-y divide-[#E9EFE6]">
                    {farmActivities.slice(0, 6).map((act) => (
                      <div key={act.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold capitalize text-[#14532D]">
                              {act.activityType.replace('_', ' ')}
                            </span>
                            <span className="text-[#526157]">· {act.farmName}</span>
                            <span className="font-mono text-[#526157]">· {act.date}</span>
                            {act.costInr !== undefined && (
                              <span className="font-mono font-semibold text-[#17211A]">
                                · ₹{act.costInr.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                          <p className="text-[#17211A] mt-0.5">{act.summary}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteFarmActivity(act.id)}
                          aria-label="Delete activity log"
                          className="p-1.5 rounded-lg text-[#526157] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleAddPreviousHarvest}
                className="pt-4 border-t border-[#E9EFE6] space-y-2.5"
              >
                <p className="text-xs font-bold text-[#17211A] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                  Record Past Harvest (Used by Yield Prediction)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    aria-label="Harvested crop"
                    type="text"
                    value={harvCrop}
                    onChange={(e) => setHarvCrop(e.target.value)}
                    placeholder="Crop"
                    className="min-h-[38px] px-2.5 rounded-lg border border-[#D7E2D2] text-xs"
                  />
                  <select
                    aria-label="Harvest season"
                    value={harvSeason}
                    onChange={(e) => setHarvSeason(e.target.value as CroppingSeason)}
                    className="min-h-[38px] px-2 rounded-lg border border-[#D7E2D2] bg-[#F5F8F3] text-xs"
                  >
                    <option value="Kharif">Kharif</option>
                    <option value="Rabi">Rabi</option>
                    <option value="Zaid">Zaid</option>
                  </select>
                  <input
                    aria-label="Harvest year"
                    type="number"
                    value={harvYear}
                    onChange={(e) => setHarvYear(e.target.value)}
                    className="min-h-[38px] px-2.5 rounded-lg border border-[#D7E2D2] font-mono text-xs"
                  />
                  <div className="flex gap-1.5">
                    <input
                      aria-label="Actual quintals per acre"
                      type="number"
                      step="0.1"
                      placeholder="qtl/ac"
                      value={harvQpa}
                      onChange={(e) => setHarvQpa(e.target.value)}
                      className="w-full min-h-[38px] px-2 rounded-lg border border-[#D7E2D2] font-mono text-xs"
                    />
                    <button
                      type="submit"
                      disabled={harvSaving || !harvQpa}
                      className="px-3 rounded-lg bg-[#166534] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
                {activeFarm.previousHarvests && activeFarm.previousHarvests.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeFarm.previousHarvests.slice(0, 4).map((h) => (
                      <span
                        key={h.id}
                        className="text-[11px] bg-[#DCFCE7] text-[#14532D] px-2.5 py-1 rounded-lg font-medium"
                      >
                        {h.cropName} ({h.season} {h.year}): {h.actualQuintalsPerAcre} qtl/ac
                      </span>
                    ))}
                  </div>
                )}
              </form>
            </div>
          )}
        </section>

        {/* Farmer Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
              <User className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#17211A]">Farmer Profile</h3>
              <p className="text-xs text-[#526157]">{user?.email}</p>
            </div>
          </div>

          {profileError && <ErrorAlert message={profileError} />}

          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-[#17211A] mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#17211A] mb-1">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98..."
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>
            <div>
              <label htmlFor="prof-exp" className="block text-xs font-semibold text-[#17211A] mb-1">
                Experience (years)
              </label>
              <input
                id="prof-exp"
                type="number"
                min={0}
                max={80}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] font-mono tabular-nums text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-state" className="block text-xs font-semibold text-[#17211A] mb-1">
                State
              </label>
              <select
                id="prof-state"
                value={stateName}
                onChange={(e) => {
                  setStateName(e.target.value);
                  const d = getDistrictsForState(e.target.value)[0];
                  if (d) setDistrict(d.name);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
              >
                {INDIAN_STATES_AND_DISTRICTS.map((s) => (
                  <option key={s.state} value={s.state}>
                    {s.state}
                  </option>
                ))}
                {!INDIAN_STATES_AND_DISTRICTS.some((s) => s.state === stateName) && (
                  <option value={stateName}>{stateName}</option>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="prof-district" className="block text-xs font-semibold text-[#17211A] mb-1">
                District
              </label>
              <input
                id="prof-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-village" className="block text-xs font-semibold text-[#17211A] mb-1">
                Village / Town
              </label>
              <input
                id="prof-village"
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] text-sm focus:outline-none focus:border-[#166534]"
              />
            </div>
            <div>
              <label htmlFor="prof-lang" className="block text-xs font-semibold text-[#17211A] mb-1">
                Preferred Language
              </label>
              <select
                id="prof-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            {profileSaved ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Profile saved
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={profileSaving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors disabled:opacity-60"
            >
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
