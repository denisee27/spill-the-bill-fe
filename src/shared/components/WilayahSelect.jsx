import { useEffect } from 'react';
import { useWilayah } from '../hooks/useWilayah';
import { ChevronDown } from 'lucide-react';
import clsx from 'clsx';

const selectClass = (disabled) => clsx(
  'input appearance-none pr-9',
  disabled
    ? 'opacity-60 cursor-not-allowed'
    : 'cursor-pointer'
);

/**
 * Cascading wilayah selector backed by our own DB.
 *
 * onChange({ province, regency, district, village }) — each item: { id, name } | null
 * showDistrict: boolean (default true)
 * showVillage: boolean (default true)
 * initialValue: { provinceId, regencyId, districtId, villageId } — for edit mode
 */
export function WilayahSelect({ onChange, showDistrict = true, showVillage = true, initialValue }) {
  const {
    provinces, regencies, districts, villages, loading,
    selectedProvince, setSelectedProvince,
    selectedRegency, setSelectedRegency,
    selectedDistrict, setSelectedDistrict,
    selectedVillage, setSelectedVillage,
  } = useWilayah(initialValue);

  useEffect(() => {
    const province = provinces.find((p) => p.id === selectedProvince) ?? null;
    const regency  = regencies.find((r) => r.id === selectedRegency)  ?? null;
    const district = districts.find((d) => d.id === selectedDistrict) ?? null;
    const village  = villages.find((v) => v.id === selectedVillage)   ?? null;
    onChange?.({ province, regency, district, village });
    // Sengaja hanya saat pilihan berubah; onChange dari induk sering dibuat ulang tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProvince, selectedRegency, selectedDistrict, selectedVillage]);

  return (
    <div className="space-y-3">
      {/* Province */}
      <div>
        <label className="label">
          Province {loading.provinces && <span className="text-dark-400">(loading…)</span>}
        </label>
        <div className="relative">
          <select
            value={selectedProvince}
            onChange={(e) => setSelectedProvince(e.target.value)}
            className={selectClass(loading.provinces)}
            disabled={loading.provinces}
          >
            <option value="">{loading.provinces ? 'Loading…' : 'Choose province'}</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dark-400 pointer-events-none" />
        </div>
      </div>

      {/* Regency */}
      <div>
        <label className="label">
          City / regency {loading.regencies && <span className="text-dark-400">(loading…)</span>}
        </label>
        <div className="relative">
          <select
            value={selectedRegency}
            onChange={(e) => setSelectedRegency(e.target.value)}
            disabled={!selectedProvince || loading.regencies}
            className={selectClass(!selectedProvince || loading.regencies)}
          >
            <option value="">
              {!selectedProvince ? 'Choose a province first' : loading.regencies ? 'Loading…' : 'Choose city / regency'}
            </option>
            {regencies.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dark-400 pointer-events-none" />
        </div>
      </div>

      {/* District */}
      {showDistrict && (
        <div>
          <label className="label">
            District {loading.districts && <span className="text-dark-400">(loading…)</span>}
          </label>
          <div className="relative">
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              disabled={!selectedRegency || loading.districts}
              className={selectClass(!selectedRegency || loading.districts)}
            >
              <option value="">
                {!selectedRegency ? 'Choose a city first' : loading.districts ? 'Loading…' : 'Choose district'}
              </option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dark-400 pointer-events-none" />
          </div>
        </div>
      )}

      {/* Village */}
      {showVillage && (
        <div>
          <label className="label">
            Village {loading.villages && <span className="text-dark-400">(loading…)</span>}
          </label>
          <div className="relative">
            <select
              value={selectedVillage}
              onChange={(e) => setSelectedVillage(e.target.value)}
              disabled={!selectedDistrict || loading.villages}
              className={selectClass(!selectedDistrict || loading.villages)}
            >
              <option value="">
                {!selectedDistrict ? 'Choose a district first' : loading.villages ? 'Loading…' : 'Choose village'}
              </option>
              {villages.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dark-400 pointer-events-none" />
          </div>
        </div>
      )}
    </div>
  );
}

export default WilayahSelect;
