/** The CTI graph: its report categories and the things reports mention, in the web app's names and colours (`pages/cti-graph`). */
import AtSign from 'lucide-react-native/icons/at-sign';
import Biohazard from 'lucide-react-native/icons/biohazard';
import Bitcoin from 'lucide-react-native/icons/bitcoin';
import Bug from 'lucide-react-native/icons/bug';
import Building2 from 'lucide-react-native/icons/building-2';
import Cpu from 'lucide-react-native/icons/cpu';
import Database from 'lucide-react-native/icons/database';
import Factory from 'lucide-react-native/icons/factory';
import FileCode from 'lucide-react-native/icons/file-code';
import FileText from 'lucide-react-native/icons/file-text';
import Flag from 'lucide-react-native/icons/flag';
import Gauge from 'lucide-react-native/icons/gauge';
import Globe from 'lucide-react-native/icons/globe';
import Hash from 'lucide-react-native/icons/hash';
import HatGlasses from 'lucide-react-native/icons/hat-glasses';
import Link from 'lucide-react-native/icons/link';
import Mail from 'lucide-react-native/icons/mail';
import MapPin from 'lucide-react-native/icons/map-pin';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Network from 'lucide-react-native/icons/network';
import Newspaper from 'lucide-react-native/icons/newspaper';
import Package from 'lucide-react-native/icons/package';
import Phone from 'lucide-react-native/icons/phone';
import Radar from 'lucide-react-native/icons/radar';
import Server from 'lucide-react-native/icons/server';
import ShieldAlert from 'lucide-react-native/icons/shield-alert';
import Skull from 'lucide-react-native/icons/skull';
import Tag from 'lucide-react-native/icons/tag';
import UserRound from 'lucide-react-native/icons/user-round';
import Users from 'lucide-react-native/icons/users';

import type { ReportType } from '@/services/report';
import type { AppIcon } from '@/types/ui';

type CategoryInfo = { key: string; label: string; one: string; color: string; icon: AppIcon; report: ReportType };

/** `one` names a single report of it, `report` is how the report screen knows it. */
export const GRAPH_CATEGORIES = [
  { key: 'general', label: 'General', one: 'General report', color: '#38bdf8', icon: FileText, report: 'strategic' },
  { key: 'leak', label: 'Leak', one: 'Leak report', color: '#f97316', icon: Database, report: 'breach' },
  { key: 'tracking', label: 'Tracking', one: 'Tracking report', color: '#22c55e', icon: Radar, report: 'breach' },
  { key: 'news', label: 'News', one: 'News article', color: '#eab308', icon: Newspaper, report: 'breach' },
  {
    key: 'defacement',
    label: 'Compromise Monitoring',
    one: 'Compromise report',
    color: '#ef4444',
    icon: ShieldAlert,
    report: 'defacement',
  },
  { key: 'chat', label: 'Chat', one: 'Chat message', color: '#06b6d4', icon: MessageCircle, report: 'chat' },
  { key: 'exploit', label: 'Exploit', one: 'Exploit report', color: '#fb7185', icon: Bug, report: 'exploit' },
  { key: 'social', label: 'Social', one: 'Social post', color: '#a78bfa', icon: Users, report: 'social' },
  { key: 'apt', label: 'APT', one: 'APT report', color: '#f43f5e', icon: HatGlasses, report: 'apt' },
  { key: 'malware', label: 'Malware', one: 'Malware report', color: '#14b8a6', icon: Biohazard, report: 'malware' },
] as const satisfies readonly CategoryInfo[];

export type GraphCategory = (typeof GRAPH_CATEGORIES)[number]['key'];

export const GRAPH_TABS: readonly { value: GraphCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...GRAPH_CATEGORIES.map(({ key, label }) => ({ value: key, label })),
];

/** The icon on a report or a category, dark on its colour. */
export const GRAPH_INK = '#020617';

/** What a report can mention, by the server's name for it. Others are named from that. */
export const ENTITY_TYPES: Record<string, { label: string; icon: AppIcon }> = {
  m_ip: { label: 'IP address', icon: Network },
  m_asns: { label: 'ASN', icon: Network },
  m_domain: { label: 'Domain', icon: Globe },
  m_url: { label: 'URL', icon: Link },
  m_encoded_urls: { label: 'Encoded URL', icon: Link },
  m_email: { label: 'Email', icon: Mail },
  m_username: { label: 'Username', icon: AtSign },
  m_mention: { label: 'Mention', icon: AtSign },
  m_social_media_profiles: { label: 'Social profile', icon: AtSign },
  m_person: { label: 'Person', icon: UserRound },
  m_author: { label: 'Author', icon: UserRound },
  m_reporter: { label: 'Reporter', icon: UserRound },
  m_phone_number: { label: 'Phone number', icon: Phone },
  m_org: { label: 'Organization', icon: Building2 },
  m_vendor: { label: 'Vendor', icon: Building2 },
  m_team: { label: 'Team', icon: Users },
  m_attacker: { label: 'Threat actor', icon: HatGlasses },
  m_alias: { label: 'Alias', icon: HatGlasses },
  campaign: { label: 'Campaign', icon: Skull },
  m_family: { label: 'Malware family', icon: Biohazard },
  m_country: { label: 'Country', icon: Flag },
  m_origin_country: { label: 'Origin country', icon: Flag },
  m_location: { label: 'Location', icon: MapPin },
  m_industry: { label: 'Industry', icon: Factory },
  m_cve: { label: 'CVE', icon: Bug },
  m_cwe: { label: 'CWE', icon: Bug },
  m_vulnerability: { label: 'Vulnerability', icon: Bug },
  m_cvss: { label: 'CVSS', icon: Gauge },
  m_severity: { label: 'Severity', icon: Gauge },
  m_risk: { label: 'Risk', icon: Gauge },
  m_product: { label: 'Product', icon: Package },
  m_version: { label: 'Version', icon: Package },
  m_platform: { label: 'Platform', icon: Cpu },
  m_web_server: { label: 'Web server', icon: Server },
  m_md5: { label: 'MD5', icon: Hash },
  m_sha1: { label: 'SHA1', icon: Hash },
  m_sha256: { label: 'SHA256', icon: Hash },
  m_sha3_384: { label: 'SHA3-384', icon: Hash },
  m_imphash: { label: 'Imphash', icon: Hash },
  m_telfhash: { label: 'Telfhash', icon: Hash },
  m_tlsh: { label: 'TLSH', icon: Hash },
  m_hashtag: { label: 'Hashtag', icon: Hash },
  m_file_name: { label: 'File name', icon: FileCode },
  m_file_paths: { label: 'File path', icon: FileCode },
  m_file_type: { label: 'File type', icon: FileCode },
  m_yara_rule: { label: 'YARA rule', icon: FileCode },
  m_mac_address: { label: 'MAC address', icon: Network },
  m_user_agents: { label: 'User agent', icon: Cpu },
  m_crypto_address: { label: 'Crypto address', icon: Bitcoin },
  m_currencies: { label: 'Currency', icon: Bitcoin },
  m_enterprise_attack_tactics: { label: 'MITRE tactic', icon: Tag },
  m_enterprise_attack_techniques: { label: 'MITRE technique', icon: Tag },
};
export const OTHER_ENTITY_ICON: AppIcon = Tag;

/** The ring around something a report mentions, by the server's `node_class`. */
export const ENTITY_COLORS: Record<string, string> = {
  geo: '#22c55e',
  identity: '#38bdf8',
  infrastructure: '#60a5fa',
  indicator: '#f59e0b',
  vulnerability: '#fb7185',
  host_indicator: '#eab308',
  financial: '#34d399',
  crypto: '#f97316',
  organization: '#a78bfa',
  source: '#94a3b8',
};
export const OTHER_ENTITY_COLOR = '#38bdf8';

/**
 * How many reports are asked for: the web's 25 at first, then more on request. It allows 800, but warns
 * above 50. The depth is always 1: at 2, one report's graph was 7 MB and 1,184 points (December 2026).
 */
export const GRAPH_LIMITS = [25, 50, 100] as const;
/** A report can mention hundreds of things, whatever the limit: the best connected of them are drawn. */
export const GRAPH_MAX_NODES = 150;

/** Sizes on the screen, in dp. They stay the same at any zoom. */
export const NODE_SIZE = { report: 28, entity: 30, category: 46 } as const;
export const LABEL_WIDTH = 92;
export const LABEL_HEIGHT = 28;
