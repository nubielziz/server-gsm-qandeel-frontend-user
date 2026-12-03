// The logos of the strip above the shop header (components/layout/logo-strip.tsx; owner, 2026-12-01): first the tools the shop
// rents, then the telecom carriers (2026-12-03, decision 012; they replaced the phone brands). A fixed list, written here and
// not read from the API: the catalog names its tools only inside the service titles. Each `file` is a logo of
// public/images/brands (a tool) or public/images/carriers (a carrier), see docs/LOGOS.md, recorded by `npm run logos`. A tool
// with no trustworthy logo file yet is not listed (docs/LOGOS.md, "Not found yet"). Brand names are not translated.

export type StripLogo = { name: string; file: string };

const logo = (name: string, slug: string): StripLogo => ({ name, file: `brands/${slug}.png` });
const carrier = (name: string, slug: string): StripLogo => ({ name, file: `carriers/${slug}.png` });

export const STRIP_TOOLS: readonly StripLogo[] = [
  logo("Chimera Tool", "chimera"),
  logo("Z3X", "z3x"),
  logo("Octoplus Box", "octoplus"),
  logo("DFT Pro Tool", "dft-pro"),
  logo("TSM Tool", "tsm-tool"),
  logo("Sigma Plus", "sigma"),
  logo("TFM Tool", "tfm-tool"),
  logo("Griffin-Unlocker", "griffin-unlocker"),
  logo("AndroidWinTool", "androidwintool"),
  logo("Android Multi Tool", "android-multi-tool"),
  logo("Infinity-Box", "infinity-box"),
  logo("MDM Fix Tool", "mdm-fix-tool"),
  logo("KG Killer Tool", "kg-killer"),
  logo("TMT Pro Tool", "tmt-pro"),
  logo("CF Tools", "cf-tools"),
  logo("MotoKingPro", "motokingpro"),
  logo("Fenix Tool Pro", "fenix-tool"),
  logo("CellTool", "celltool"),
  logo("TR Tools Pro", "tr-tools"),
  logo("MobileSea Service Tool", "mobilesea"),
  logo("RTC Tool", "rtc-tool"),
  logo("Galaxy Multi Tool", "galaxy-multi-tool"),
  logo("E-GSM Tool", "e-gsm"),
  logo("SmartTool", "smarttool"),
  logo("MultiUnlock Tool", "multiunlock"),
  logo("OumseGsmTool Pro", "oumsegsmtool"),
  logo("Alien Tool", "alien-tool"),
  logo("Cerberus Tool Pro", "cerberus-tool"),
  logo("AnonySHU", "anonyshu"),
];

/**
 * The telecom carriers (owner, 2026-12-03, decision 012), in place of the phone brands: files of public/images/carriers. The
 * order mixes the regions so no corner of the world fills a stretch of the row. `carriers/t-mobile.png` is not listed: it is
 * the same picture as `carriers/telekom.png` (the Deutsche Telekom mark), and one mark must not stand twice in the row.
 */
export const STRIP_CARRIERS: readonly StripLogo[] = [
  carrier("AT&T", "at-t"),
  carrier("Verizon", "verizon"),
  carrier("Vodafone", "vodafone"),
  carrier("Orange", "orange"),
  carrier("O2", "o2"),
  carrier("STC", "stc"),
  carrier("du", "du"),
  carrier("Umniah", "umniah"),
  carrier("WE", "we"),
  carrier("Jawwal", "jawwal"),
  carrier("Korek", "korek"),
  carrier("Omantel", "omantel"),
  carrier("Turkcell", "turkcell"),
  carrier("Telekom", "telekom"),
  carrier("Telefónica", "telefonica"),
  carrier("Movistar", "movistar"),
  carrier("Airtel", "airtel"),
  carrier("Jio", "jio"),
  carrier("Rakuten", "rakuten"),
  carrier("Virgin Media", "virgin-media"),
];

export const STRIP_LOGOS: readonly StripLogo[] = [...STRIP_TOOLS, ...STRIP_CARRIERS];
