// The logos of the strip above the shop header (components/layout/logo-strip.tsx; owner, 2026-12-01): first the tools the shop
// rents, then the phone brands. A fixed list, written here and not read from the API: the catalog names its tools only inside
// the service titles. Each `file` is a logo of public/images/brands (docs/LOGOS.md), recorded by `npm run logos`. A tool
// with no trustworthy logo file yet is not listed (docs/LOGOS.md, "Not found yet"). Brand names are not translated.

export type StripLogo = { name: string; file: string };

const logo = (name: string, slug: string): StripLogo => ({ name, file: `brands/${slug}.png` });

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

export const STRIP_PHONES: readonly StripLogo[] = [
  logo("Apple", "apple"),
  logo("Samsung", "samsung"),
  logo("Xiaomi", "xiaomi"),
  logo("Huawei", "huawei"),
  logo("Honor", "honor"),
  logo("OPPO", "oppo"),
  logo("vivo", "vivo"),
  logo("realme", "realme"),
  logo("OnePlus", "oneplus"),
  logo("Motorola", "motorola"),
  logo("Google", "google"),
  logo("Nokia", "nokia"),
  logo("LG", "lg"),
  logo("Sony", "sony"),
  logo("Tecno", "tecno"),
  logo("Infinix", "infinix"),
  logo("itel", "itel"),
  logo("Lenovo", "lenovo"),
  logo("ZTE", "zte"),
  logo("TCL", "tcl"),
  logo("Alcatel", "alcatel"),
  logo("ASUS", "asus"),
  logo("HTC", "htc"),
];

export const STRIP_LOGOS: readonly StripLogo[] = [...STRIP_TOOLS, ...STRIP_PHONES];
