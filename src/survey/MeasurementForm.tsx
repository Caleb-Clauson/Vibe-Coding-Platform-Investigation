import { useState, type FormEvent, type ReactNode } from 'react';
import { ZONES, SECURITY_MODES, NETWORK_PURPOSES, GUEST_ISOLATION_OPTIONS, type MeasurementInput } from '../types';
import { SECURITY_LABELS, PURPOSE_LABELS, ISOLATION_LABELS } from '../lib/securityConfiguration';
import {
  validateMeasurementForm,
  type MeasurementFormErrors,
  type MeasurementFormValues,
} from '../lib/validation';

interface MeasurementFormProps {
  mode: 'add' | 'edit';
  initialValues: MeasurementFormValues;
  onSubmit: (input: MeasurementInput) => void;
  onCancel?: () => void;
}

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

function Field({ id, label, hint, error, className, children }: FieldProps) {
  return (
    <div className={className ? `field ${className}` : 'field'}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function MeasurementForm({ mode, initialValues, onSubmit, onCancel }: MeasurementFormProps) {
  const [values, setValues] = useState<MeasurementFormValues>(initialValues);
  const [errors, setErrors] = useState<MeasurementFormErrors>({});

  const errorCount = Object.keys(errors).length;

  function updateField(field: keyof MeasurementFormValues, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateMeasurementForm(values);
    setErrors(result.errors);
    if (result.input) onSubmit(result.input);
  }

  return (
    <form className="measurement-form" onSubmit={handleSubmit} noValidate>
      {errorCount > 0 && (
        <p className="alert alert-error" role="alert">
          Please correct {errorCount} {errorCount === 1 ? 'field' : 'fields'} below.
        </p>
      )}

      <div className="form-grid">
        <Field id="locationName" label="Location name" hint="A short name, such as 'Front desk' or 'Storage room'." error={errors.locationName} className="field-full">
          <input
            id="locationName"
            className="input"
            type="text"
            maxLength={60}
            value={values.locationName}
            aria-invalid={Boolean(errors.locationName)}
            onChange={(event) => updateField('locationName', event.target.value)}
          />
        </Field>

        <Field id="zone" label="Zone" error={errors.zone}>
          <select
            id="zone"
            className="input"
            value={values.zone}
            aria-invalid={Boolean(errors.zone)}
            onChange={(event) => updateField('zone', event.target.value)}
          >
            {ZONES.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
        </Field>

        <Field id="signalDbm" label="Signal strength (dBm)" hint="Usually -30 (very strong) to -90 (very weak)." error={errors.signalDbm}>
          <input
            id="signalDbm"
            className="input"
            type="number"
            inputMode="numeric"
            step={1}
            placeholder="-55"
            value={values.signalDbm}
            aria-invalid={Boolean(errors.signalDbm)}
            onChange={(event) => updateField('signalDbm', event.target.value)}
          />
        </Field>

        <Field id="x" label="Horizontal position (0-100)" hint="0 is the left edge of the map, 100 is the right." error={errors.x}>
          <input
            id="x"
            className="input"
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            max={100}
            value={values.x}
            aria-invalid={Boolean(errors.x)}
            onChange={(event) => updateField('x', event.target.value)}
          />
        </Field>

        <Field id="y" label="Vertical position (0-100)" hint="0 is the top edge of the map, 100 is the bottom." error={errors.y}>
          <input
            id="y"
            className="input"
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            max={100}
            value={values.y}
            aria-invalid={Boolean(errors.y)}
            onChange={(event) => updateField('y', event.target.value)}
          />
        </Field>

        <Field id="ssid" label="Network name (SSID)" hint="The Wi-Fi name exactly as shown on your device." error={errors.ssid}>
          <input
            id="ssid"
            className="input"
            type="text"
            maxLength={32}
            value={values.ssid}
            aria-invalid={Boolean(errors.ssid)}
            onChange={(event) => updateField('ssid', event.target.value)}
          />
        </Field>

        <Field id="bssid" label="Access point ID (BSSID)" hint="Six pairs of characters, such as AA:BB:CC:DD:EE:FF." error={errors.bssid}>
          <input
            id="bssid"
            className="input"
            type="text"
            placeholder="AA:BB:CC:DD:EE:FF"
            value={values.bssid}
            aria-invalid={Boolean(errors.bssid)}
            onChange={(event) => updateField('bssid', event.target.value)}
          />
        </Field>
        <fieldset className="security-fields field-full">
          <legend>Security configuration (optional)</legend>
          <p className="field-hint">Use supplied or administrator-verified information. Leave unknown settings unassessed; signal strength and network names do not reveal encryption.</p>
          <div className="form-grid">
            <Field id="securityMode" label="Wireless security" error={errors.securityMode}>
              <select id="securityMode" className="input" value={values.securityMode ?? 'unknown'} onChange={event => updateField('securityMode', event.target.value)} aria-invalid={Boolean(errors.securityMode)}>
                {SECURITY_MODES.map(mode => <option key={mode} value={mode}>{SECURITY_LABELS[mode]}</option>)}
              </select>
            </Field>
            <Field id="networkPurpose" label="Network purpose" error={errors.networkPurpose}>
              <select id="networkPurpose" className="input" value={values.networkPurpose ?? 'unknown'} onChange={event => updateField('networkPurpose', event.target.value)} aria-invalid={Boolean(errors.networkPurpose)}>
                {NETWORK_PURPOSES.map(purpose => <option key={purpose} value={purpose}>{PURPOSE_LABELS[purpose]}</option>)}
              </select>
            </Field>
            <Field id="guestIsolation" label="Guest isolation" error={errors.guestIsolation}>
              <select id="guestIsolation" className="input" value={values.guestIsolation ?? 'unknown'} onChange={event => updateField('guestIsolation', event.target.value)} aria-invalid={Boolean(errors.guestIsolation)}>
                {GUEST_ISOLATION_OPTIONS.map(isolation => <option key={isolation} value={isolation}>{ISOLATION_LABELS[isolation]}</option>)}
              </select>
            </Field>
            <Field id="authorizationStatus" label="Administrator verification" error={errors.authorizationStatus}>
              <select id="authorizationStatus" className="input" value={values.authorizationStatus ?? 'unknown'} onChange={event => updateField('authorizationStatus', event.target.value)} aria-invalid={Boolean(errors.authorizationStatus)}>
                <option value="unknown">Unknown / Not assessed</option>
                <option value="confirmed-unauthorized-internal">Confirmed unauthorized AND connected internally</option>
              </select>
            </Field>
            <Field id="evidenceNotes" label="Verification evidence" hint="Required only for a confirmed unauthorized internal AP. Record how the administrator verified both facts; do not enter passwords or personal data." error={errors.evidenceNotes} className="field-full">
              <textarea id="evidenceNotes" className="input" rows={3} maxLength={500} value={values.evidenceNotes ?? ''} onChange={event => updateField('evidenceNotes', event.target.value)} aria-invalid={Boolean(errors.evidenceNotes)} />
            </Field>
          </div>
        </fieldset>
      </div>

      <div className="form-actions">
        {mode === 'edit' && onCancel && (
          <button type="button" className="button button-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="button button-primary">
          {mode === 'edit' ? 'Save changes' : 'Add reading'}
        </button>
      </div>
    </form>
  );
}
