/** Orion API paths. Keep server routes here instead of as strings inside services. */
export const ENDPOINTS = {
  auth: {
    /** POST, form-encoded. Returns a token, or a 2FA challenge. */
    token: '/api/token',
    twoFactorVerify: '/api/token/2fa/verify',
    demo: '/api/token/demo',
    /** Exchanges the current, still valid access token for a new one. */
    refresh: '/api/token/refresh',
    logout: '/api/logout',
    signup: '/api/signup',
    /** Emails a new verification link. The server's path is misspelled ("verificaion"); keep it as is. */
    resendVerification: '/api/signup/verificaion',
    /** POST <path>/<verification_token> */
    verifyEmail: '/api/verify',
    forgotPassword: '/api/forgot',
    /** Resets 2FA and password with a recovery key. */
    recover: '/api/recover',
    updatePassword: '/api/updatePassword',
  },
  account: {
    /** POST. Changes the signed-in user's password and turns 2FA on or off (spec §3.8, §3.10). */
    updateCurrentUser: '/api/update/current/user',
    /** POST. Deletes the signed-in account; needs the current password (spec §3.9). */
    delete: '/api/account/delete',
  },
  /** POST `{}`. The web's session data: permissions and where the tenant stands. Also holds tenant secrets: read only what `utils/tenant-node.ts` reads. */
  tenantNode: '/api/get/tenant/node',
  /** GET. The server's public settings: its name, whether AI is on. */
  settings: '/api/public',
  /** GET. How much each index holds, how it changed, and the countries its records name: Home. */
  insight: '/api/insight',
  /** GET ?category=&country=&page=&limit=&days=. The records behind one country on Home's map. */
  insightCountry: '/api/insight/country',
  ai: {
    /** POST `{ data: [text] }`, asked again every 2 s while it answers pending. */
    summarize: '/api/nlp/summarize/ai',
  },
  search: {
    /** GET ?q=. Suggestions while the user types. */
    autocomplete: '/api/search/autocomplete',
    /** One record's full report: GET `<report>/<type>/<m_hash>`, the type from `REPORT_LAYOUTS` in services/report.ts. `<report>/<type>/stix/<id>` is its STIX bundle. */
    report: '/api/search',
    consolidated: '/api/search/consolidated',
    /** POST. Actors & Malware: its own screen, and asked alongside every Deep Search, as on the web. */
    aptIntel: '/api/search/apt-intel',
    /** GET. `{ families, countries }`: values for the APT tab's filters. */
    aptOptions: '/api/search/apt/families',
    /** GET. `{ countries, content_types, reporters }`: values for the Malware tab's filters. */
    malwareOptions: '/api/search/malware/filter-options',
    /** POST. General Intelligence, the web's Strategic page. */
    strategic: '/api/search/strategic',
    /** POST. Data Breach. */
    breach: '/api/search/breach',
    /** POST. Compromise Monitoring. */
    defacement: '/api/search/defacement',
    /** POST. Social. */
    social: '/api/search/social',
    /** POST. Exploit. */
    exploit: '/api/search/exploit',
    /** GET ?field=&q=&limit=. Values for Exploit's CVE, CWE, product and tag filters. */
    exploitSuggestions: '/api/search/exploit/suggestions',
    /** POST. Marketplace. */
    marketplace: '/api/search/marketplace',
    /** POST `{ data_point_type, model_type, query_value, edge, depth }`, all text. The CTI graph around something. */
    graph: '/api/graph',
    /** POST. IOC lookup in stealer logs: the IOC tab. */
    stealerIoc: '/api/search/stealer/ioc',
  },
  /** Geo Fencing. */
  geo: {
    /** POST `{ size }`. Every facility in the world, streamed as lines of `size` records. Over 100 MB: load it once. */
    facilities: '/api/search/map-entities/stream',
    /** POST `{ lat_min, lat_max, lon_min, lon_max }`. The planes there now, about 660 bytes each. */
    planes: '/api/satellite/livetrack/aircraft',
    /** POST `{ icao24 }`. One plane, with the path it flew. */
    plane: '/api/satellite/livetrack/aircraft/icao',
    /** POST the same four bounds. The ships there now. */
    ships: '/api/satellite/livetrack/ships',
    /** POST `{ mmsi }`. */
    ship: '/api/satellite/livetrack/ships/mmsi',
    /** POST a consolidated search with `location_only`. Every kind of record at once: no filter for one kind works. */
    threats: '/api/threat/lens',
    /** POST `{ places: [{ city, country }] }`. Where those cities are, about 4 ms each. */
    cities: '/api/threat/lens/cities',
  },
  /** Entity Lookup. All need the server's `scanning` right. */
  lookup: {
    /** POST `{ text: { query } }`. Wanted List: answers at once with `{ cards_data }`, 100 records at most. */
    wanted: '/api/dynamic/wanted',
    /** POST `{ text: { name } }`. A scan (`services/scan-job.ts`): 10 s or so, about 90 records for "photoshop". */
    software: '/api/dynamic/software',
    /**
     * POST `{ text: { domain, selector } }`, or `{ text: { raw_email } }` with an email's headers. A scan without
     * an id: the same request is sent again until it is done, about 3 s. Without a selector it lists the domain's.
     */
    dkim: '/api/dkim/check',
    /**
     * POST `{ domain, scanType: 'typosquatting_deep' }`. Lookalike Scanner: a scan of about 2 minutes, whose
     * answers hold what it has found so far.
     */
    lookalike: '/api/urlscan/typosquatting',
    /**
     * POST `{ text, job_id }`. Text Analysis: answers at once, in under 2 s (9 s for 5,000 characters). Not in the
     * server's API docs. Only links that start with "http" are checked.
     */
    text: '/api/nexus/analyze-text',
    /**
     * POST `{ text: { wallet } }` or `{ text: { hash } }`. Crypto Scanner: a scan of about 3 s, Bitcoin only. A new one
     * cancels the user's one before.
     */
    crypto: '/api/crypto/scan',
  },
  /** The scans Deep Search starts alongside its results (the web's "Threats Scans Report"). */
  scans: {
    /** POST `{ domain, scanType }` (`?force_new=true`): starts a basic, SEO or repo scan job. */
    urlscanDomain: '/api/urlscan/domain',
    /** Scan jobs: `POST <jobs>/<scan_id>/poll` reads a job's progress and, once done, its result; `GET <jobs>/<scan_id>` the whole job. */
    jobs: '/api/scan-jobs',
    /** POST `{ text: { ... } }`, asked again every 2 s while it answers pending: live lookups by kind. */
    live: {
      user: '/api/dynamic/user',
      social: '/api/dynamic/social',
      cracked: '/api/dynamic/cracked',
      software: '/api/dynamic/software',
    },
  },
} as const;
