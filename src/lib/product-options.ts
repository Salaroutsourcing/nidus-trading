/**
 * Helpers for products that expose selectable size / capacity options.
 *
 * Options are stored inside the Product `specifications` JSON under reserved
 * keys so no schema migration is required. Display code strips these keys
 * before rendering the specifications table.
 */

export const OPTIONS_SPEC_KEY = "_options";
export const OPTION_LABEL_SPEC_KEY = "_optionLabel";

export function packProductOptions(
  specs: Record<string, string>,
  options?: string[] | null,
  optionLabel?: string | null
): Record<string, string> {
  const next = { ...specs };
  if (options?.length) {
    next[OPTIONS_SPEC_KEY] = JSON.stringify(options);
    next[OPTION_LABEL_SPEC_KEY] = optionLabel?.trim() || "Specification";
  } else {
    delete next[OPTIONS_SPEC_KEY];
    delete next[OPTION_LABEL_SPEC_KEY];
  }
  return next;
}

export function unpackProductOptions(specs: Record<string, string>): {
  options: string[];
  optionLabel: string;
  displaySpecs: Record<string, string>;
} {
  const displaySpecs = { ...specs };
  const rawOptions = displaySpecs[OPTIONS_SPEC_KEY];
  const optionLabel =
    displaySpecs[OPTION_LABEL_SPEC_KEY]?.trim() || "Specification";
  delete displaySpecs[OPTIONS_SPEC_KEY];
  delete displaySpecs[OPTION_LABEL_SPEC_KEY];

  let options: string[] = [];
  if (rawOptions) {
    try {
      const parsed = JSON.parse(rawOptions);
      if (Array.isArray(parsed)) {
        options = parsed
          .map((value) => String(value).trim())
          .filter(Boolean);
      }
    } catch {
      options = rawOptions
        .split("|")
        .map((value) => value.trim())
        .filter(Boolean);
    }
  }

  return { options, optionLabel, displaySpecs };
}
