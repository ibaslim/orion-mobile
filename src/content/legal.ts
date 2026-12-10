/**
 * The Terms of Service and Privacy Policy, as published on orionintelligence.org (/terms, /privacy).
 * The wording is copied verbatim from the website. Keep it in step with the site: when the site's
 * "Updated" date changes, copy the new text here and change `updated`. App Store and Google Play also
 * need the public URLs (`url`) in the store listing.
 */

/** A link inside a paragraph: an app route (starts with "/") or a web address. */
export type LegalLink = { text: string; href: string };
/** Paragraph text: plain, or plain runs mixed with links. */
export type LegalText = string | readonly (string | LegalLink)[];

export type LegalBlock =
  | { kind: 'paragraph'; text: LegalText }
  /** A bulleted list. An item with a `lead` starts with it in bold, e.g. "Service providers." */
  | { kind: 'list'; items: readonly (string | { lead: string; text: string })[] }
  /** Short labelled entries, e.g. each kind of information collected. */
  | { kind: 'entries'; items: readonly { term: string; text: string }[] }
  /** A highlighted note with a bold opening, e.g. "Verify before acting." */
  | { kind: 'note'; lead: string; text: LegalText }
  | { kind: 'contact'; email: string; company: string; location: string };

export type LegalSection = { number: string; title: string; blocks: readonly LegalBlock[] };

export type LegalDocument = {
  title: string;
  /** As shown on the website. */
  updated: string;
  description: string;
  /** The website's "at a glance" summary. */
  glance: readonly string[];
  sections: readonly LegalSection[];
  /** The published version, for the store listing and "Read on the website". */
  url: string;
};

const SITE = 'https://www.orionintelligence.org';
const COMPANY = { company: 'Genesis Technologies', location: 'St. Petersburg, Florida, United States' };
const CONTACT_PAGE: LegalLink = { text: 'contact page', href: `${SITE}/contact` };
const DISCLOSURE_FORM: LegalLink = {
  text: 'private disclosure form',
  href: 'https://github.com/Orion-Intelligence/Orion-Intelligence-Solution/security/advisories/new',
};

export const LEGAL_ROUTES = { terms: '/legal/terms', privacy: '/legal/privacy' } as const;

/** The copyright line at the foot of the sign-in screens and the Account tab. */
export const COPYRIGHT_LINE = 'Copyright © 2025 · Powered by Orion Intelligence';

export const TERMS: LegalDocument = {
  title: 'Terms of Service',
  updated: 'November 15, 2026',
  description:
    'The terms that apply when you visit orionintelligence.org or use the Orion Intelligence platform, APIs, and related services.',
  url: `${SITE}/terms`,
  glance: [
    'Use Orion only for lawful, authorized security and intelligence work.',
    'Scan only systems you own or have permission to test.',
    'You keep ownership of the content you put into Orion.',
    'Support response commitments are in our SLA.',
  ],
  sections: [
    {
      number: '01',
      title: 'Agreement to these terms',
      blocks: [
        {
          kind: 'paragraph',
          text: 'These Terms of Service (“Terms”) are an agreement between you and Genesis Technologies (“we”, “us”). They cover this website, orionintelligence.org, and the Orion Intelligence web platform, APIs, browser extension, and related services we operate (together, the “Service”). By using the Service, you agree to these Terms.',
        },
        {
          kind: 'paragraph',
          text: 'If you use the Service for an organization, you confirm that you can accept these Terms for it, and “you” includes that organization. If your organization has a signed agreement with us, such as an order form or master agreement, that agreement takes precedence where it differs from these Terms.',
        },
      ],
    },
    {
      number: '02',
      title: 'Accounts and access',
      blocks: [
        {
          kind: 'list',
          items: [
            'Accounts are issued by us or by your organization’s administrator. The Service is for professional use and is not intended for anyone under the age of majority.',
            'Give accurate account information and keep it up to date.',
            'Keep your credentials and API keys confidential, and use multi-factor authentication where it is available.',
            'You are responsible for activity under your account. Tell us promptly if you suspect unauthorized access.',
          ],
        },
      ],
    },
    {
      number: '03',
      title: 'Acceptable use',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Use the Service only for lawful and authorized cybersecurity, OSINT, threat intelligence, investigation, monitoring, and analysis work. You must not:',
        },
        {
          kind: 'list',
          items: [
            'Break any law, or infringe the privacy, intellectual property, or other rights of others.',
            'Use information from the Service to harass, stalk, threaten, expose, or discriminate against any person.',
            'Use exposed credentials or other data from the Service to access accounts or systems you are not authorized to access.',
            'Scan, probe, or test networks, domains, applications, or devices that you do not own or have permission to test.',
            'Use the Service to decide a person’s eligibility for employment, credit, insurance, housing, or similar purposes.',
            'Resell, redistribute, or publish data from the Service except as your subscription allows.',
            'Bypass or interfere with security controls, quotas, rate limits, tenant separation, or the operation of the Service.',
            'Copy, reverse engineer, or build a competing product from the Service, except where the law expressly allows it.',
            'Upload malicious files other than to the analysis features built for that purpose, or content you have no right to share.',
          ],
        },
      ],
    },
    {
      number: '04',
      title: 'Scans, lookups, and monitoring',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Some features contact third-party systems directly, including vulnerability, web, and network scans and live profile lookups. You are responsible for having authorization for every target you submit and for complying with the law and any terms that apply to the target. We may refuse, limit, or stop scans or lookups that appear unauthorized or harmful, and we keep records of scan activity.',
        },
      ],
    },
    {
      number: '05',
      title: 'Intelligence data',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The Service surfaces information collected from open, social, technical, deep-web, dark-web, breach, and other sources. We do not create or verify that content, and it may be incomplete, outdated, or inaccurate. Orion is not a consumer reporting agency, and its data must not be used as a consumer report.',
        },
        {
          kind: 'note',
          lead: 'Verify before acting.',
          text: [
            'Confirm findings independently before taking consequential action, and handle information about people lawfully. Our ',
            { text: 'Privacy Policy', href: LEGAL_ROUTES.privacy },
            ' explains how we handle it.',
          ],
        },
      ],
    },
    {
      number: '06',
      title: 'Your content',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You keep all rights to the content you put into the Service, such as search terms, cases, notes, uploaded files, and monitored assets. You give us a limited right to host, process, and display it only to provide, secure, and support the Service for you. You are responsible for having the rights needed to submit your content.',
        },
      ],
    },
    {
      number: '07',
      title: 'Our software and intellectual property',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The Service, its software, design, documentation, and the Orion name and marks belong to Genesis Technologies and its licensors. Subject to these Terms and your subscription, we give you a limited, non-exclusive, non-transferable right to use the Service for your internal purposes during your subscription.',
        },
        {
          kind: 'paragraph',
          text: 'Source code we make publicly visible remains proprietary unless the license in its repository says otherwise. If you send us feedback or suggestions, we may use them without obligation to you.',
        },
      ],
    },
    {
      number: '08',
      title: 'API use',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Keep API keys confidential and use the API within the documented limits and quotas. We may throttle, suspend, or revoke keys that are exposed, abused, or used in a way that harms the Service or other customers. The API reference describes the available endpoints.',
        },
      ],
    },
    {
      number: '09',
      title: 'Subscriptions and fees',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Paid plans, prices, and billing terms are set out in your quote or order. Fees are due as stated there and do not include taxes. Fees are non-refundable, except where the law requires otherwise. We may suspend access for overdue amounts after giving notice. Trial and evaluation access may be changed or ended at any time and is not covered by the SLA.',
        },
      ],
    },
    {
      number: '10',
      title: 'Third-party services',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The Service can connect to third-party data sources, enrichment and AI services, and notification tools. Those services are governed by their own terms and privacy practices, and we are not responsible for them. Review them before enabling an integration.',
        },
      ],
    },
    {
      number: '11',
      title: 'Availability and support',
      blocks: [
        {
          kind: 'paragraph',
          text: [
            'Our support response, maintenance, and incident communication commitments for paid subscriptions are in the ',
            { text: 'Service Level Agreement', href: `${SITE}/sla` },
            '. We may add, change, or remove features over time, and we will give reasonable notice before removing functionality that is material to a paid subscription.',
          ],
        },
      ],
    },
    {
      number: '12',
      title: 'Suspension and termination',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We may suspend or end your access if you breach these Terms, create a security risk or legal exposure for us or others, or do not pay fees when due. We will give notice where it is practical to do so. You may stop using the Service at any time; any subscription commitment in your order still applies.',
        },
        {
          kind: 'paragraph',
          text: 'When access ends, your right to use the Service stops. Where the Service supports it, we will help you export your content on request before or shortly after termination; after that, we delete it according to our retention practices.',
        },
      ],
    },
    {
      number: '13',
      title: 'Disclaimers',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Except as expressly stated in these Terms or the SLA, the Service and all intelligence data are provided “as is” and “as available”, without warranties of any kind, to the extent the law allows. We do not guarantee that results are complete or accurate or that the Service will detect every threat or exposure.',
        },
      ],
    },
    {
      number: '14',
      title: 'Limitation of liability',
      blocks: [
        {
          kind: 'paragraph',
          text: 'To the extent the law allows, neither party is liable for indirect, incidental, special, consequential, or punitive damages, or for lost profits, revenue, data, or goodwill. Our total liability for all claims relating to the Service is limited to the amount you paid us for the Service in the 12 months before the event giving rise to the claim. These limits do not apply where the law does not permit them.',
        },
      ],
    },
    {
      number: '15',
      title: 'Indemnity',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You will defend and indemnify Genesis Technologies against third-party claims arising from your content, or from your scans or other use of the Service in breach of these Terms or the law.',
        },
      ],
    },
    {
      number: '16',
      title: 'Changes to these terms',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We may update these Terms as the Service or the law changes. We will post the new version here and revise the “Updated” date, and we will give notice of material changes before they take effect. Continuing to use the Service after that date means you accept the updated Terms.',
        },
      ],
    },
    {
      number: '17',
      title: 'Contact us',
      blocks: [
        { kind: 'paragraph', text: 'For questions about these Terms, contact us:' },
        { kind: 'contact', email: 'support@orionintelligence.org', ...COMPANY },
        {
          kind: 'paragraph',
          text: ['To report a security vulnerability, use our ', DISCLOSURE_FORM, '. For anything else, use the ', CONTACT_PAGE, '.'],
        },
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  updated: 'November 15, 2026',
  description:
    'How Orion Intelligence collects, uses, shares, and protects information on this website and across the web platform, APIs, and related services.',
  url: `${SITE}/privacy`,
  glance: [
    'We do not sell personal or investigative information.',
    'No advertising or analytics cookies on this website.',
    'Exposure-check results are cached only in your browser, for up to 24 hours.',
    'Privacy requests go to privacy@orionintelligence.org.',
  ],
  sections: [
    {
      number: '01',
      title: 'Scope and responsibility',
      blocks: [
        {
          kind: 'paragraph',
          text: 'This policy explains how Genesis Technologies (“we”, “us”) handles information when you visit orionintelligence.org (this website) and when you use the Orion Intelligence web platform, APIs, and support channels we operate (together, the “Service”). The Orion Social browser extension is covered by a separate privacy policy.',
        },
        {
          kind: 'paragraph',
          text: 'If your employer, customer, tenant administrator, or another organization provides your account or operates its own deployment, that organization may control the information processed in that instance. Its privacy notice and instructions may apply in addition to, or instead of, this policy. Questions about an organization-managed account should first go to that organization.',
        },
        {
          kind: 'paragraph',
          text: ['Use of the Service is also governed by our ', { text: 'Terms of Service', href: LEGAL_ROUTES.terms }, '.'],
        },
      ],
    },
    {
      number: '02',
      title: 'This website and the exposure check',
      blocks: [
        { kind: 'paragraph', text: 'This website has no accounts or sign-in. It processes a small amount of information to work:' },
        {
          kind: 'entries',
          items: [
            {
              term: 'Exposure check searches',
              text: 'When you search an email address or username on the homepage, that identifier is sent to Orion’s search service at try.orionintelligence.org to look for matching records in indexed stealer-log data. Searches are subject to a daily quota and to the usage and security logging described below.',
            },
            {
              term: 'Results cached on your device',
              text: 'To avoid repeat lookups, your browser keeps recent search results in local storage for up to 24 hours, at most 100 searches. This copy stays on your device; you can remove it by clearing this site’s data in your browser.',
            },
            {
              term: 'Preferences',
              text: 'Your theme and language choices are saved in local storage so the site remembers them on your next visit.',
            },
            {
              term: 'Hosting and third-party resources',
              text: 'Our hosting provider records standard request logs, such as IP address, browser, requested page, and time, to deliver and secure the site. Fonts load from Google Fonts, so your browser sends your IP address and browser details to Google when a page loads. Links to DeepIntel.si, GitHub, social networks, and the reporting portal lead to services with their own privacy practices.',
            },
            {
              term: 'Messages you send us',
              text: 'The contact form opens your own email app; nothing is submitted through this website. When you email us, we receive the details you choose to include.',
            },
          ],
        },
      ],
    },
    {
      number: '03',
      title: 'Information we collect',
      blocks: [
        {
          kind: 'paragraph',
          text: 'On the platform, the information processed depends on the features you use and how your instance is configured. It may include:',
        },
        {
          kind: 'entries',
          items: [
            {
              term: 'Account and organization information',
              text: 'Your name, username, email address, organization or tenant, role, account preferences, authentication and recovery details, multi-factor authentication settings, and information an administrator supplies to create or manage your account.',
            },
            {
              term: 'Content and investigative activity',
              text: 'Search terms, investigation targets, cases, notes, reports, monitored profiles or assets, alerts, exports, uploaded files, API requests, extension results, and other content you submit, generate, or choose to store in the Service.',
            },
            {
              term: 'Usage, audit, and security information',
              text: 'Actions performed in the Service, timestamps, search and feature activity, login and authentication events, administrative changes, exports, errors, and audit records used to secure the Service and support organizational oversight.',
            },
            {
              term: 'Device, connection, and communication information',
              text: 'IP address, browser and device details, user-agent information, requested URLs, session identifiers, cookies or local-storage values, diagnostic logs, and the contents of support, account, or security communications you send us.',
            },
          ],
        },
      ],
    },
    {
      number: '04',
      title: 'Investigative and threat-intelligence data',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The Service helps authorized users search, correlate, monitor, and analyze information from open, social, technical, deep-web, dark-web, breach, and other intelligence sources. That material may contain identifiers and other information about people, accounts, organizations, infrastructure, or incidents, including information the subject did not provide directly to us.',
        },
        {
          kind: 'note',
          lead: 'Responsible use matters.',
          text: 'Authorized users and their organizations are responsible for having a lawful purpose and appropriate authority for their searches, monitoring, exports, and downstream use. Intelligence may be incomplete, outdated, duplicated, or inaccurate and should be independently verified before consequential action is taken.',
        },
      ],
    },
    {
      number: '05',
      title: 'How we use information',
      blocks: [
        {
          kind: 'list',
          items: [
            'Provide, operate, maintain, and configure the Service and its APIs.',
            'Authenticate users, manage tenants and permissions, and protect accounts.',
            'Run the searches, scans, collections, monitoring, analysis, alerts, reports, and exports you request.',
            'Enable case management, collaboration, administration, and audit functions.',
            'Detect abuse, investigate security events, troubleshoot errors, and enforce applicable terms.',
            'Respond to support requests and send operational, account, and security notices.',
            'Understand performance and improve the reliability, safety, and functionality of the Service.',
            'Comply with law, lawful requests, and our legal obligations, and protect legal rights.',
          ],
        },
        {
          kind: 'paragraph',
          text: 'We do not sell account or investigative information, and we do not use it for third-party behavioral advertising.',
        },
      ],
    },
    {
      number: '06',
      title: 'Legal bases',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Where applicable law requires a legal basis, we process personal information as necessary to provide the Service and perform our agreements; for legitimate interests such as securing, supporting, and improving the Service; to comply with legal obligations; and with consent where consent is requested. When an organization controls an account or deployment, that organization determines its own legal bases for the investigations and other processing it directs.',
        },
      ],
    },
    {
      number: '07',
      title: 'How information is shared',
      blocks: [
        { kind: 'paragraph', text: 'We disclose information only as reasonably necessary in the following circumstances:' },
        {
          kind: 'list',
          items: [
            {
              lead: 'Within your organization.',
              text: 'Tenant administrators and authorized members may access account details, cases, activity, audit records, and content according to their roles and the organization’s settings.',
            },
            {
              lead: 'Service providers.',
              text: 'Vendors that support hosting, storage, email delivery, security, diagnostics, or other operations may process limited information for us under appropriate contractual restrictions.',
            },
            {
              lead: 'Legal and safety reasons.',
              text: 'We may disclose information when reasonably necessary to comply with law or lawful process, protect people or the Service, investigate abuse, or establish, exercise, or defend legal claims.',
            },
            {
              lead: 'Business changes or your direction.',
              text: 'Information may be transferred in connection with a merger, financing, acquisition, reorganization, or sale of assets, or shared when you direct us to do so or provide consent.',
            },
          ],
        },
      ],
    },
    {
      number: '08',
      title: 'Integrations and external sources',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Some features connect to external data sources, enrichment services, AI services, notification channels, or tools selected or configured by you or your organization. The information sent to an integration depends on the feature and may include search terms, indicators, source content, or account identifiers needed to complete the request. External services process information under their own terms and privacy practices. Review those terms and your organization’s configuration before enabling or using an integration.',
        },
      ],
    },
    {
      number: '09',
      title: 'Cookies and local storage',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The platform uses cookies and browser storage for essential functions such as authentication, session continuity, security, language, theme, and interface preferences; blocking essential storage may prevent sign-in or other features from working. This website stores only the theme, language, and cached search results described above. Neither uses cookies or storage for cross-site behavioral advertising. An independently operated deployment may add its own tools, and its operator is responsible for explaining those practices.',
        },
      ],
    },
    {
      number: '10',
      title: 'Data retention',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We retain information for as long as needed to provide and secure the Service, maintain required audit and business records, resolve disputes, enforce agreements, and comply with law. Retention may vary by data type, tenant settings, contract, and deployment. When information is deleted, limited copies may remain temporarily in backups or be retained where required for security, fraud prevention, legal compliance, or the establishment or defense of claims. Operators of organization-managed or self-hosted instances set their own retention practices.',
        },
      ],
    },
    {
      number: '11',
      title: 'Security',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We use administrative, technical, and organizational safeguards designed to protect information, including access controls, tenant and role separation, authentication controls, audit logging, protected network transport, and monitoring appropriate to the Service. Customers and users are responsible for protecting credentials, enabling available security features, assigning access appropriately, and securing their devices and integrations. No method of transmission, processing, or storage can be guaranteed completely secure.',
        },
      ],
    },
    {
      number: '12',
      title: 'International transfers',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Depending on the hosting region, your location, and the services or integrations configured for your account, information may be processed in countries other than the one where you live. Where required, we use recognized safeguards for international transfers. Organization-managed and self-hosted deployments determine their own hosting locations and transfer arrangements.',
        },
      ],
    },
    {
      number: '13',
      title: 'Your rights and choices',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Depending on your location and the circumstances, you may have rights to access, correct, delete, restrict, or object to processing of your personal information; receive a portable copy; withdraw consent; or complain to a data-protection authority. These rights may be subject to legal exceptions and identity verification.',
        },
        {
          kind: 'paragraph',
          text: 'For an organization-managed account, submit your request to the organization that provided the account, because it generally controls that data. For an Orion-operated account or a concern about information in Orion-operated intelligence data, contact us using the address below with enough detail for us to locate and evaluate the request. We may preserve information where retention is legally required or needed to protect rights and security.',
        },
      ],
    },
    {
      number: '14',
      title: 'Children’s privacy',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The Service is a professional investigative and security platform and is not directed to children. It is not intended for anyone under the age of majority in their jurisdiction, and we do not knowingly invite children to create accounts.',
        },
      ],
    },
    {
      number: '15',
      title: 'Changes to this policy',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We may update this policy as the Service, our practices, or legal requirements change. When we do, we will revise the “Last updated” date at the top of this page. Where required, we will give additional notice of material changes before they take effect.',
        },
      ],
    },
    {
      number: '16',
      title: 'Contact us',
      blocks: [
        {
          kind: 'paragraph',
          text: 'For questions about this policy, privacy requests concerning an Orion-operated account, or concerns about information processed by the Orion-operated Service, contact us:',
        },
        { kind: 'contact', email: 'privacy@orionintelligence.org', ...COMPANY },
        { kind: 'paragraph', text: ['For anything else, use the ', CONTACT_PAGE, '.'] },
      ],
    },
  ],
};
