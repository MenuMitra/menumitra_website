/**
 * Menu Bulk Upload CSV utilities, validation rules, and Option A AI System Prompt generator.
 * Kept aligned with v2.4_api/app/api/website.py (bulk_upload_file & generate_sample_bulk_csv).
 */

export const MENU_CSV_COLUMNS = [
  'Menu',
  'UID',
  'Category',
  'Food Type',
  'Ingredients',
  'Spicy Index',
  'Unit Value',
  'Unit Type',
  'Default Price',
  'Dine-in Price',
  'Parcel Price',
  'Delivery Price',
  'Drive-through Price',
  'Discount Type',
  'Discount Value',
  'Calories Per Serving',
  'Calories Per 100g',
  'Shortcut Code',
  'Portion 1 Name',
  'Portion 1 Price',
  'Portion 1 Unit Value',
  'Portion 1 Unit Type',
  'Portion 1 Dine-in Price',
  'Portion 1 Parcel Price',
  'Portion 1 Delivery Price',
  'Portion 1 Drive-through Price',
  'Portion 2 Name',
  'Portion 2 Price',
  'Portion 2 Unit Value',
  'Portion 2 Unit Type',
  'Portion 2 Dine-in Price',
  'Portion 2 Parcel Price',
  'Portion 2 Delivery Price',
  'Portion 2 Drive-through Price',
  'Portion 3 Name',
  'Portion 3 Price',
  'Portion 3 Unit Value',
  'Portion 3 Unit Type',
  'Portion 3 Dine-in Price',
  'Portion 3 Parcel Price',
  'Portion 3 Delivery Price',
  'Portion 3 Drive-through Price',
] as const;

export const ALLOWED_FOOD_TYPES = new Set([
  'veg',
  'nonveg',
  'non-veg',
  'non_veg',
  'vegan',
  'egg',
]);

export const ALLOWED_SPICY_INDICES = new Set(['1', '2', '3']);
export const ALLOWED_DISCOUNT_TYPES = new Set(['', 'none', 'no', 'null', '0', 'percent', 'fixed']);

const NUMERIC_COLUMNS = [
  'Unit Value',
  'Default Price',
  'Dine-in Price',
  'Parcel Price',
  'Delivery Price',
  'Drive-through Price',
  'Discount Value',
  'Calories Per Serving',
  'Calories Per 100g',
  'Portion 1 Price',
  'Portion 1 Unit Value',
  'Portion 1 Dine-in Price',
  'Portion 1 Parcel Price',
  'Portion 1 Delivery Price',
  'Portion 1 Drive-through Price',
  'Portion 2 Price',
  'Portion 2 Unit Value',
  'Portion 2 Dine-in Price',
  'Portion 2 Parcel Price',
  'Portion 2 Delivery Price',
  'Portion 2 Drive-through Price',
  'Portion 3 Price',
  'Portion 3 Unit Value',
  'Portion 3 Dine-in Price',
  'Portion 3 Parcel Price',
  'Portion 3 Delivery Price',
  'Portion 3 Drive-through Price',
] as const;

export interface ParsedCsvRow {
  lineNumber: number; // Spreadsheet line number (header = line 1, first data row = line 2)
  values: Record<string, string>;
}

export interface ParsedMenuCsv {
  headers: string[];
  rows: ParsedCsvRow[];
}

export interface CsvRowIssue {
  lineNumber: number;
  menu: string;
  severity: 'error' | 'warning';
  column?: string;
  message: string;
}

export interface CsvValidationResult {
  missingRequiredHeaders: string[];
  missingOptionalHeaders: string[];
  issues: CsvRowIssue[];
  errorRowLines: Set<number>;
  warningRowLines: Set<number>;
  validRowCount: number;
}

export interface CategorySummary {
  menu_cat_id: number;
  menu_cat_code: string;
  name: string;
  is_active?: boolean;
  menu_count?: number;
}

/**
 * Parse RFC-4180 CSV text into headers + line-numbered row records.
 */
export function parseMenuCsv(rawText: string): ParsedMenuCsv {
  const text = rawText.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM if present
  const records: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    records.push(currentRow);
  }

  // Drop trailing completely empty lines
  while (
    records.length > 0 &&
    records[records.length - 1].every((cell) => cell.trim() === '')
  ) {
    records.pop();
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0].map((h) => h.trim());
  const rows: ParsedCsvRow[] = [];

  for (let r = 1; r < records.length; r++) {
    const rowCells = records[r];
    if (rowCells.every((c) => c.trim() === '')) continue;
    const values: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (header) {
        values[header] = (rowCells[idx] ?? '').trim();
      }
    });
    rows.push({
      lineNumber: r + 1,
      values,
    });
  }

  return { headers, rows };
}

function escapeCsvCell(value: string): string {
  const str = value ?? '';
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeMenuCsv(headers: string[], rows: ParsedCsvRow[]): string {
  const effectiveHeaders = headers.length > 0 ? headers : [...MENU_CSV_COLUMNS];
  const lines = [effectiveHeaders.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      effectiveHeaders.map((h) => escapeCsvCell(row.values[h] ?? '')).join(',')
    );
  }
  return lines.join('\r\n');
}

export function downloadTextAsCsv(filename: string, content: string): void {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate a local fallback sample CSV matching generate_sample_bulk_csv("menu").
 */
export function buildFallbackSampleCsv(): string {
  const sampleRows: ParsedCsvRow[] = [
    {
      lineNumber: 2,
      values: {
        Menu: 'Pasta Carbonara',
        UID: '',
        Category: 'MENCAT1',
        'Food Type': 'veg',
        Ingredients: 'Pasta, Cream, Cheese',
        'Spicy Index': '2',
        'Unit Value': '250',
        'Unit Type': 'Grams',
        'Default Price': '350',
        'Dine-in Price': '380',
        'Parcel Price': '360',
        'Delivery Price': '390',
        'Drive-through Price': '355',
        'Discount Type': 'none',
        'Discount Value': '',
        'Calories Per Serving': '',
        'Calories Per 100g': '',
        'Shortcut Code': '101',
        'Portion 1 Name': 'Half',
        'Portion 1 Price': '200',
        'Portion 1 Unit Value': '125',
        'Portion 1 Unit Type': 'Grams',
        'Portion 1 Dine-in Price': '210',
        'Portion 1 Parcel Price': '205',
        'Portion 1 Delivery Price': '215',
        'Portion 1 Drive-through Price': '208',
        'Portion 2 Name': 'Full',
        'Portion 2 Price': '350',
        'Portion 2 Unit Value': '250',
        'Portion 2 Unit Type': 'Grams',
        'Portion 2 Dine-in Price': '380',
        'Portion 2 Parcel Price': '360',
        'Portion 2 Delivery Price': '390',
        'Portion 2 Drive-through Price': '355',
      },
    },
    {
      lineNumber: 3,
      values: {
        Menu: 'Chicken Burger',
        UID: '',
        Category: 'MENCAT2',
        'Food Type': 'nonveg',
        Ingredients: 'Chicken Patty, Lettuce, Bun',
        'Spicy Index': '3',
        'Unit Value': '200',
        'Unit Type': 'Piece',
        'Default Price': '250',
        'Dine-in Price': '280',
        'Parcel Price': '260',
        'Delivery Price': '290',
        'Drive-through Price': '255',
        'Discount Type': 'percent',
        'Discount Value': '10',
        'Calories Per Serving': '480',
        'Calories Per 100g': '240',
        'Shortcut Code': '102',
      },
    },
  ];
  return serializeMenuCsv([...MENU_CSV_COLUMNS], sampleRows);
}

/**
 * Validate parsed CSV rows against backend rules before uploading.
 */
export function validateMenuCsv(
  parsed: ParsedMenuCsv,
  options: {
    isAdmin: boolean;
    knownCategoryCodes?: Set<string>;
  }
): CsvValidationResult {
  const headerSet = new Set(parsed.headers);
  const requiredHeaders = options.isAdmin
    ? ['Category', 'Menu']
    : ['Category', 'Menu', 'Food Type', 'Spicy Index'];

  const missingRequiredHeaders = requiredHeaders.filter((h) => !headerSet.has(h));
  const missingOptionalHeaders = MENU_CSV_COLUMNS.filter(
    (h) => !headerSet.has(h) && !requiredHeaders.includes(h)
  );

  const issues: CsvRowIssue[] = [];
  const errorRowLines = new Set<number>();
  const warningRowLines = new Set<number>();
  const seenShortcutCodes = new Map<string, number>();

  const addIssue = (issue: CsvRowIssue) => {
    issues.push(issue);
    if (issue.severity === 'error') {
      errorRowLines.add(issue.lineNumber);
    } else {
      warningRowLines.add(issue.lineNumber);
    }
  };

  for (const row of parsed.rows) {
    const v = row.values;
    const menuName = v['Menu'] || '';
    const categoryCode = v['Category'] || '';

    if (!menuName) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: '(empty)',
        severity: 'error',
        column: 'Menu',
        message: 'Menu name is required.',
      });
    }

    if (!categoryCode) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: menuName || '(empty)',
        severity: 'error',
        column: 'Category',
        message: 'Category code (menu_cat_code) is required.',
      });
    } else if (
      options.knownCategoryCodes &&
      options.knownCategoryCodes.size > 0 &&
      !options.knownCategoryCodes.has(categoryCode)
    ) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: menuName || '(empty)',
        severity: 'error',
        column: 'Category',
        message: `Category code '${categoryCode}' was not found in this outlet's category list.`,
      });
    }

    const foodType = (v['Food Type'] || '').toLowerCase();
    if (!foodType) {
      if (!options.isAdmin) {
        addIssue({
          lineNumber: row.lineNumber,
          menu: menuName,
          severity: 'warning',
          column: 'Food Type',
          message: "Empty Food Type defaults to 'veg' on upload.",
        });
      }
    } else if (!ALLOWED_FOOD_TYPES.has(foodType)) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: menuName,
        severity: 'error',
        column: 'Food Type',
        message: `Invalid Food Type '${v['Food Type']}'. Use veg, nonveg, vegan, or egg.`,
      });
    }

    const spicyIndex = v['Spicy Index'] || '';
    if (spicyIndex && !ALLOWED_SPICY_INDICES.has(spicyIndex)) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: menuName,
        severity: 'error',
        column: 'Spicy Index',
        message: `Invalid Spicy Index '${spicyIndex}'. Must be 1, 2, or 3.`,
      });
    }

    for (const col of NUMERIC_COLUMNS) {
      const raw = v[col];
      if (raw && raw.toLowerCase() !== 'nan' && raw.toLowerCase() !== 'none') {
        const n = Number(raw);
        if (Number.isNaN(n) || !Number.isFinite(n)) {
          addIssue({
            lineNumber: row.lineNumber,
            menu: menuName,
            severity: 'error',
            column: col,
            message: `${col} '${raw}' is not a valid number.`,
          });
        }
      }
    }

    if (!v['Default Price'] && !v['Price'] && !v['Portion 1 Price']) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: menuName,
        severity: 'warning',
        column: 'Default Price',
        message: 'No Default Price provided — menu will be created without a base price.',
      });
    }

    const dType = (v['Discount Type'] || '').toLowerCase();
    if (dType && !ALLOWED_DISCOUNT_TYPES.has(dType)) {
      addIssue({
        lineNumber: row.lineNumber,
        menu: menuName,
        severity: 'error',
        column: 'Discount Type',
        message: "Discount Type must be 'none', 'percent', or 'fixed'.",
      });
    } else if (dType === 'percent' || dType === 'fixed') {
      const dVal = Number(v['Discount Value'] || '');
      if (!v['Discount Value'] || Number.isNaN(dVal) || dVal <= 0) {
        addIssue({
          lineNumber: row.lineNumber,
          menu: menuName,
          severity: 'error',
          column: 'Discount Value',
          message: `Discount Value > 0 is required when Discount Type is '${dType}'.`,
        });
      } else if (dType === 'percent' && dVal >= 100) {
        addIssue({
          lineNumber: row.lineNumber,
          menu: menuName,
          severity: 'error',
          column: 'Discount Value',
          message: 'Percent discount must be less than 100.',
        });
      }
    }

    const sc = v['Shortcut Code'] || '';
    if (sc) {
      if (!/^\d+$/.test(sc)) {
        addIssue({
          lineNumber: row.lineNumber,
          menu: menuName,
          severity: 'error',
          column: 'Shortcut Code',
          message: `Shortcut Code '${sc}' must contain digits only.`,
        });
      } else if (sc.length > 10) {
        addIssue({
          lineNumber: row.lineNumber,
          menu: menuName,
          severity: 'error',
          column: 'Shortcut Code',
          message: 'Shortcut Code cannot exceed 10 digits.',
        });
      } else if (seenShortcutCodes.has(sc)) {
        addIssue({
          lineNumber: row.lineNumber,
          menu: menuName,
          severity: 'error',
          column: 'Shortcut Code',
          message: `Duplicate Shortcut Code '${sc}' (already used on line ${seenShortcutCodes.get(sc)}).`,
        });
      } else {
        seenShortcutCodes.set(sc, row.lineNumber);
      }
    }
  }

  return {
    missingRequiredHeaders,
    missingOptionalHeaders,
    issues,
    errorRowLines,
    warningRowLines,
    validRowCount: parsed.rows.length - errorRowLines.size,
  };
}

/**
 * Build a short, token-efficient Option A AI System Prompt with plain-text compact sample CSV
 * (eliminating sparse empty-comma runs that cause LLM column shifts) and AI category-code rules.
 */
export function buildMenuExtractionPrompt(params: {
  outletName?: string;
  outletId?: number;
  outletCode?: string;
  categories?: CategorySummary[];
}): string {
  const outletLine = params.outletId
    ? `Outlet: ${params.outletName || 'Selected Outlet'} (id:${params.outletId}${params.outletCode ? `, code:${params.outletCode}` : ''})`
    : '';

  let nextCatNum = 1;
  if (params.categories && params.categories.length > 0) {
    for (const c of params.categories) {
      const m = c.menu_cat_code.match(/^MENCAT(\d+)$/i);
      if (m) {
        nextCatNum = Math.max(nextCatNum, parseInt(m[1], 10) + 1);
      }
    }
  }

  const categoryRule =
    params.categories && params.categories.length > 0
      ? `Category codes: ${params.categories.map((c) => `${c.menu_cat_code}=${c.name}`).join(', ')}. For new sections, generate MENCAT${nextCatNum}+ sequentially (never names).`
      : 'Category: group menu sections and assign sequential codes MENCAT1, MENCAT2, ... (never category names).';

  const compactHeaders = [
    'Menu',
    'Category',
    'Food Type',
    'Ingredients',
    'Spicy Index',
    'Default Price',
    'Portion 1 Name',
    'Portion 1 Price',
    'Portion 2 Name',
    'Portion 2 Price',
    'Portion 3 Name',
    'Portion 3 Price',
  ];

  const compactSampleCsv = serializeMenuCsv(compactHeaders, [
    {
      lineNumber: 2,
      values: {
        Menu: 'मटण मसाला प्लेट',
        Category: 'MENCAT1',
        'Food Type': 'nonveg',
        Ingredients: 'Mutton, Onion, Tomato, Spices',
        'Spicy Index': '3',
        'Default Price': '240',
      },
    },
    {
      lineNumber: 3,
      values: {
        Menu: 'मटण मालवणी हंडी',
        Category: 'MENCAT1',
        'Food Type': 'nonveg',
        Ingredients: 'Mutton, Coconut, Malvani Spices',
        'Spicy Index': '3',
        'Default Price': '450',
        'Portion 1 Name': 'Half',
        'Portion 1 Price': '450',
        'Portion 2 Name': 'Full',
        'Portion 2 Price': '850',
      },
    },
  ]);

  return [
    `Extract all dishes from the menu images into UTF-8 CSV.${outletLine ? ` ${outletLine}` : ''}`,
    categoryRule,
    'Rules: Food Type=veg|nonveg|vegan|egg; Spicy Index=1|2|3; Prices=numbers only (no ₹).',
    'Default Price is REQUIRED on every row (never blank; for Half/Full items, set Default Price=lowest portion price AND fill Portion 1..3; for single items, leave Portion columns empty).',
    'Infer missing Food Type, Spicy Index, and short Ingredients with high confidence. Quote fields with commas.',
    'Optional columns (add only if printed on menu): Unit Value, Unit Type, Dine-in Price, Parcel Price, Delivery Price, Discount Type (none|percent|fixed), Discount Value, Shortcut Code (digits only).',
    'Keep exact column count per row (11 commas for the 12 columns below). Output ONLY raw CSV text (or a downloadable .csv via Python) with no markdown or commentary.',
    '',
    'Sample CSV (plain text):',
    compactSampleCsv,
  ].join('\n');
}
