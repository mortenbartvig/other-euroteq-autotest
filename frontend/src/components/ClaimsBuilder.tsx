/**
 * Form fields for the usual MyAcademicID claims of a test user, kept in sync with the raw claims JSON.
 * The JSON string stays the single source of truth: every field reads from it and writes back into it,
 * so claims the form does not know about are preserved and can be edited in the JSON box.
 */

export type Claims = Record<string, unknown>;

export const BASE_SCOPES = ['openid', 'email', 'schac_personal_unique_code'];
/** The institution's own scopes, usually <domain>/persons and <domain>/results. */
const INSTITUTION_SCOPE_SUFFIXES = ['persons', 'results'];
const PERSONAL_CODE_PREFIX = 'urn:schac:personalUniqueCode:int:esi:';
const PERSONAL_CODE_RE = /^urn:schac:personalUniqueCode:int:esi:([^:]*):(.*)$/;

/** Parses a claims JSON string; '' is an empty object, anything else that is not a JSON object is null. */
export function parseClaims(json: string | null | undefined): Claims | null {
  if (!json || !json.trim()) return {};
  try {
    const v = JSON.parse(json);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Claims) : null;
  } catch {
    return null;
  }
}

export function stringifyClaims(claims: Claims): string {
  return Object.keys(claims).length ? JSON.stringify(claims, null, 2) : '';
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function splitScopes(scope: unknown): string[] {
  return str(scope).split(/\s+/).filter(Boolean);
}

function institutionScopes(domain: string): string[] {
  return domain ? INSTITUTION_SCOPE_SUFFIXES.map((s) => `${domain}/${s}`) : [];
}

/** The first schac_personal_unique_code (a string or an array of strings). */
function firstPersonalCode(claims: Claims): string {
  const v = claims.schac_personal_unique_code;
  if (Array.isArray(v)) return str(v[0]);
  return str(v);
}

function setOrDelete(claims: Claims, key: string, value: string) {
  if (value === '') delete claims[key];
  else claims[key] = value;
}

/** Writes the personal code as the first array entry, keeping any further codes. */
function setPersonalCode(claims: Claims, code: string) {
  const old = claims.schac_personal_unique_code;
  const rest = Array.isArray(old) ? old.slice(1) : [];
  const codes = code ? [code, ...rest] : rest;
  if (codes.length) claims.schac_personal_unique_code = codes;
  else delete claims.schac_personal_unique_code;
}

/**
 * Claims for a new test user: the home organization and scopes of an existing user on the same
 * home server (if any), so only the personal fields have to be filled in.
 */
export function newUserClaims(existing: (string | null)[]): string {
  const claims: Claims = { email_verified: true, scope: BASE_SCOPES.join(' ') };
  for (const json of existing) {
    const c = parseClaims(json);
    const domain = c ? str(c.schac_home_organization) : '';
    if (c && domain) {
      claims.schac_home_organization = domain;
      if (str(c.scope)) claims.scope = c.scope;
      break;
    }
  }
  return stringifyClaims(claims);
}

interface ClaimsBuilderProps {
  value: string;
  onChange: (json: string) => void;
}

export function ClaimsBuilder({ value, onChange }: ClaimsBuilderProps) {
  const parsed = parseClaims(value);
  const claims: Claims = parsed ?? {};
  const invalid = parsed === null;

  const email = str(claims.email);
  const givenName = str(claims.given_name);
  const familyName = str(claims.family_name);
  const domain = str(claims.schac_home_organization);
  const personalCode = firstPersonalCode(claims);
  const codeMatch = personalCode.match(PERSONAL_CODE_RE);
  const personalId = codeMatch ? codeMatch[2] : '';
  const customCode = personalCode !== '' && !codeMatch;
  const scopes = splitScopes(claims.scope);

  function update(fn: (c: Claims) => void) {
    const next: Claims = { ...claims };
    fn(next);
    onChange(stringifyClaims(next));
  }

  function setEmail(v: string) {
    update((c) => {
      // sub and eduperson_principal_name follow the email while they are unset or equal to it
      for (const key of ['sub', 'eduperson_principal_name']) {
        if (c[key] === undefined || c[key] === email) setOrDelete(c, key, v);
      }
      setOrDelete(c, 'email', v);
    });
  }

  function setNamePart(key: 'given_name' | 'family_name', v: string) {
    update((c) => {
      const oldFull = [givenName, familyName].filter(Boolean).join(' ');
      setOrDelete(c, key, v);
      // name follows given + family name while it is unset or still equal to them
      if (c.name === undefined || c.name === oldFull) {
        setOrDelete(c, 'name', [str(c.given_name), str(c.family_name)].filter(Boolean).join(' '));
      }
    });
  }

  function setDomain(v: string) {
    update((c) => {
      setOrDelete(c, 'schac_home_organization', v);
      // keep the personal code and the <domain>/persons, <domain>/results scopes on the same domain
      if (codeMatch) setPersonalCode(c, `${PERSONAL_CODE_PREFIX}${v}:${codeMatch[2]}`);
      const oldInst = institutionScopes(domain);
      const newInst = institutionScopes(v);
      let next = scopes.flatMap((s) => {
        const i = oldInst.indexOf(s);
        return i < 0 ? [s] : newInst[i] ? [newInst[i]] : [];
      });
      if (!domain && v && scopes.join(' ') === BASE_SCOPES.join(' ')) next = [...next, ...newInst];
      setOrDelete(c, 'scope', next.join(' '));
    });
  }

  function setPersonalId(v: string) {
    update((c) => setPersonalCode(c, v ? `${PERSONAL_CODE_PREFIX}${domain}:${v}` : ''));
  }

  function toggleScope(s: string) {
    update((c) => {
      const next = scopes.includes(s) ? scopes.filter((x) => x !== s) : [...scopes, s];
      setOrDelete(c, 'scope', next.join(' '));
    });
  }

  const suggestedScopes = [...BASE_SCOPES, ...institutionScopes(domain)];

  return (
    <div className="claims-builder">
      {invalid && (
        <div className="alert alert-error">
          The claims JSON below is not a valid JSON object. Fix it to use these fields again.
        </div>
      )}
      <fieldset disabled={invalid} className="claims-fieldset">
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="s123456@student.dtu.dk"
            />
            <span className="form-hint">Also used for sub and eduperson_principal_name unless set otherwise.</span>
          </div>
          <div className="form-group claims-checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={claims.email_verified === true}
                onChange={(e) => update((c) => {
                  if (e.target.checked) c.email_verified = true;
                  else delete c.email_verified;
                })}
              />
              Email verified
            </label>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Given name</label>
            <input
              className="form-input"
              value={givenName}
              onChange={(e) => setNamePart('given_name', e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Family name</label>
            <input
              className="form-input"
              value={familyName}
              onChange={(e) => setNamePart('family_name', e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Full name</label>
            <input
              className="form-input"
              value={str(claims.name)}
              onChange={(e) => update((c) => setOrDelete(c, 'name', e.target.value))}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Home organization (schac_home_organization)</label>
            <input
              className="form-input"
              value={domain}
              onChange={(e) => setDomain(e.target.value.trim())}
              placeholder="dtu.dk"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Personal ID (e.g. CWIS number for DTU)</label>
            <input
              className="form-input"
              value={personalId}
              onChange={(e) => setPersonalId(e.target.value.trim())}
              disabled={customCode}
              placeholder="149683"
            />
            <span className="form-hint mono claims-urn">
              {customCode
                ? 'Custom schac_personal_unique_code: edit it in the JSON below.'
                : `${PERSONAL_CODE_PREFIX}${domain || '<domain>'}:${personalId || '<id>'}`}
            </span>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Sub</label>
            <input
              className="form-input"
              value={str(claims.sub)}
              onChange={(e) => update((c) => setOrDelete(c, 'sub', e.target.value))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">eduPerson principal name</label>
            <input
              className="form-input"
              value={str(claims.eduperson_principal_name)}
              onChange={(e) => update((c) => setOrDelete(c, 'eduperson_principal_name', e.target.value))}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Scope</label>
          <input
            className="form-input mono"
            value={str(claims.scope)}
            onChange={(e) => update((c) => setOrDelete(c, 'scope', e.target.value))}
            placeholder="openid email schac_personal_unique_code dtu.dk/persons dtu.dk/results"
          />
          <div className="scope-chips">
            {suggestedScopes.map((s) => (
              <button
                key={s}
                type="button"
                className={`scope-chip${scopes.includes(s) ? ' scope-chip-on' : ''}`}
                onClick={() => toggleScope(s)}
              >
                {scopes.includes(s) ? '✓ ' : '+ '}
                {s}
              </button>
            ))}
          </div>
          <span className="form-hint">
            Space-separated. Click a suggestion to add or remove it, or type any other scope, e.g. the
            institution's own scope URIs if they are not &lt;domain&gt;/persons and &lt;domain&gt;/results.
          </span>
        </div>
      </fieldset>
    </div>
  );
}
