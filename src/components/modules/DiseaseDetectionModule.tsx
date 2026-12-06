import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Eye,
  Info,
  Leaf,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAgri } from '../../context/AgriContext';
import { apiClient } from '../../lib/apiClient';
import { validateImageUpload } from '../../utils/agronomy';
import { ErrorAlert, SkeletonRows, SourceBanner } from '../SourceNotice';
import type { DiseaseDetectionResponse } from '../../types/agrismart';

const COMMON_CROPS = [
  'Basmati Paddy (Rice)',
  'Bt Cotton',
  'Wheat',
  'Tomato',
  'Groundnut',
  'Chickpea (Chana)',
  'Indian Mustard',
  'Hybrid Maize',
  'Potato',
  'Chilli',
];

export function DiseaseDetectionModule() {
  const { activeFarm, saveAnalysis } = useAgri();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [cropName, setCropName] = useState(activeFarm?.currentCrop || 'Tomato');
  const [symptomsNote, setSymptomsNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [fileError, setFileError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<DiseaseDetectionResponse | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  const handleFileSelected = (file: File | undefined) => {
    setFileError(null);
    setApiError(null);
    if (!file) return;

    const check = validateImageUpload(file.type, file.size);
    if (!check.valid) {
      setFileError(check.error || 'Invalid image file.');
      setPreviewUrl('');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
        setMimeType(file.type);
        setFileName(file.name);
      }
    };
    reader.onerror = () => {
      setFileError('Could not read the selected image file. Please try another photo.');
    };
    reader.readAsDataURL(file);
  };

  const runInspection = async () => {
    setApiError(null);
    setSavedFlag(false);

    if (!previewUrl || !mimeType) {
      setFileError('Please upload or capture a crop leaf photo first.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.detectDisease({
        imageBase64: previewUrl,
        mimeType,
        fileName: fileName || 'leaf.jpg',
        cropName,
        symptomsNote,
        district: activeFarm?.district,
        season: activeFarm?.season,
      });
      setResult(response);
      if (response.available && activeFarm) {
        await saveAnalysis({
          farmId: activeFarm.id,
          farmName: activeFarm.name,
          moduleType: 'disease',
          source: response.source,
          model: response.model,
          title: `${response.diseaseName} (${response.affectedCrop})`,
          summary: `${response.plainExplanation} Urgent step: ${response.urgentAction}`,
          severity: response.severity,
          highlights: [
            `Severity: ${response.severity}`,
            `Confidence: ${response.confidenceLabel}`,
            ...response.organicTreatments.slice(0, 2),
          ],
        });
        setSavedFlag(true);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Plant disease scan failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    void runInspection();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#17211A]">Plant Disease Detection</h2>
        <p className="text-sm text-[#526157] mt-1">
          Upload or capture a clear daylight leaf photograph (JPEG, PNG, or WebP up to 5 MB) for
          Llama 3.2 Vision inspection.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <label htmlFor="leaf-photo-input" className="block text-xs font-semibold text-[#17211A] mb-1.5">
              Leaf Photograph Upload / Camera
            </label>
            <input
              ref={fileInputRef}
              id="leaf-photo-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="sr-only"
            />
            <input
              ref={cameraInputRef}
              id="leaf-camera-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="sr-only"
            />

            <div className="rounded-2xl border border-dashed border-[#A7BBA0] bg-[#F5F8F3] p-4 text-center space-y-3">
              {previewUrl ? (
                <div className="space-y-2">
                  <img
                    src={previewUrl}
                    alt={`Uploaded leaf sample for ${cropName}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-48 object-cover rounded-xl border border-[#D7E2D2]"
                  />
                  <p className="text-xs text-[#526157] truncate">{fileName}</p>
                </div>
              ) : (
                <div className="py-5 space-y-2">
                  <Upload className="w-7 h-7 text-[#166534] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#17211A]">
                    Upload or capture a leaf photo
                  </p>
                  <p className="text-xs text-[#526157]">JPEG, PNG, or WebP · Max 5 MB</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D7E2D2] bg-white text-xs font-semibold text-[#17211A] hover:border-[#166534] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  {previewUrl ? 'Change Photo' : 'Browse Photo'}
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D7E2D2] bg-[#DCFCE7] text-xs font-semibold text-[#14532D] hover:bg-[#BBF7D0] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  Use Camera
                </button>
              </div>
            </div>
            {fileError && <p className="text-xs text-[#DC2626] mt-1.5">{fileError}</p>}
          </div>

          <div>
            <label htmlFor="disease-crop" className="block text-xs font-semibold text-[#17211A] mb-1">
              Crop Name (optional hint)
            </label>
            <select
              id="disease-crop"
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534]"
            >
              {COMMON_CROPS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="disease-notes" className="block text-xs font-semibold text-[#17211A] mb-1">
              What do you observe on the plant? (optional)
            </label>
            <textarea
              id="disease-notes"
              rows={3}
              value={symptomsNote}
              onChange={(e) => setSymptomsNote(e.target.value)}
              placeholder="e.g. Yellow curling leaves, white powder on underside, or brown rings on lower leaves"
              className="w-full px-3 py-2.5 rounded-xl border border-[#D7E2D2] bg-white text-sm focus:outline-none focus:border-[#166534]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Leaf className="w-4 h-4" aria-hidden="true" />
            {loading ? 'Inspecting leaf photograph...' : 'Analyze Leaf Photo'}
          </button>
        </form>

        {/* Diagnosis Result */}
        <div className="lg:col-span-7 space-y-4">
          {apiError && <ErrorAlert message={apiError} onRetry={() => void runInspection()} />}
          {loading && <SkeletonRows count={3} />}

          {!loading && !result && (
            <div className="bg-white border border-[#D7E2D2] rounded-3xl p-8 text-center space-y-2.5">
              <Leaf className="w-8 h-8 text-[#166534] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#17211A]">
                Photo-based plant disease inspection
              </h3>
              <p className="text-sm text-[#526157] max-w-md mx-auto leading-relaxed">
                Take a close-up photo of an affected leaf in natural daylight. AgriSmart uses Llama
                3.2 Vision when configured and never fabricates results if Vision AI is offline.
              </p>
            </div>
          )}

          {!loading && result && (
            <div className="space-y-4">
              <SourceBanner
                source={result.source}
                modelOrProvider={result.model}
                notice={result.notice}
              />

              {!result.available ? (
                <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#17211A]">
                        {result.diseaseName}
                      </h3>
                      <p className="text-xs text-[#526157] mt-0.5">{result.confidenceLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runInspection()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-xs font-semibold text-[#166534] hover:border-[#166534] inline-flex items-center gap-1.5 shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Retry Analysis
                    </button>
                  </div>

                  <p className="text-sm text-[#17211A] leading-relaxed">{result.plainExplanation}</p>

                  {result.uncertaintyNote && (
                    <div className="rounded-xl bg-amber-50 border border-[#F59E0B]/40 p-3.5 text-xs text-[#92400E] flex items-start gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{result.uncertaintyNote}</span>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E9EFE6]">
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-[#14532D]">Safe Field Precautions</h4>
                      <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                        {result.preventionSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-[#17211A]">Follow-Up Monitoring</h4>
                      <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                        {result.followUpMonitoring.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </section>
              ) : (
                <section className="bg-white border border-[#D7E2D2] rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#526157]">
                        Plant: <strong className="text-[#17211A]">{result.affectedCrop}</strong> ·{' '}
                        {result.scientificName}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#17211A] mt-0.5">
                        {result.diseaseName}
                      </h3>
                      <p className="text-xs text-[#526157] mt-0.5">
                        Confidence: <strong className="text-[#17211A]">{result.confidenceLabel}</strong>
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase ${
                          result.severity === 'high'
                            ? 'text-[#DC2626]'
                            : result.severity === 'moderate'
                              ? 'text-[#B45309]'
                              : 'text-[#166534]'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {result.severity} severity
                      </span>
                      {savedFlag && (
                        <p className="text-xs text-[#166534] font-medium flex items-center justify-end gap-1 mt-0.5">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Saved to history
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#17211A] leading-relaxed">{result.plainExplanation}</p>

                  {result.uncertaintyNote && (
                    <div className="rounded-xl bg-amber-50 border border-[#F59E0B]/40 p-3 text-xs text-[#92400E] flex items-start gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{result.uncertaintyNote}</span>
                    </div>
                  )}

                  <div className="rounded-xl bg-[#DCFCE7] border border-[#86EFAC] p-3.5 text-sm text-[#14532D]">
                    <strong className="font-semibold">Immediate Next Step:</strong>{' '}
                    {result.urgentAction}
                  </div>

                  {result.visibleSymptoms.length > 0 && (
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-[#17211A] flex items-center gap-1.5">
                        <Eye className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                        Visible Symptoms Detected
                      </h4>
                      <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                        {result.visibleSymptoms.map((sym, i) => (
                          <li key={i}>{sym}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E9EFE6]">
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-[#14532D] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        Organic &amp; Low-Cost Care
                      </h4>
                      <ul className="space-y-1.5 text-xs text-[#17211A] leading-relaxed list-disc pl-4">
                        {result.organicTreatments.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-[#6B4E37] flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        Suggested Chemical Options
                      </h4>
                      <ul className="space-y-1.5 text-xs text-[#17211A] leading-relaxed list-disc pl-4">
                        {result.chemicalTreatments.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-[#E9EFE6]">
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-[#17211A]">Prevention Methods</h4>
                      <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                        {result.preventionSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-[#14532D]">Follow-Up Monitoring Advice</h4>
                      <ul className="space-y-1 text-xs text-[#526157] leading-relaxed list-disc pl-4">
                        {result.followUpMonitoring.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
