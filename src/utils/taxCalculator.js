// Canadian payroll tax estimator — 2025 tax year figures (CRA).
// Simplified: ignores Ontario surtax/health premium, QC abatement, and BPA
// phase-out for incomes above ~$177k. Good for take-home estimates, not filing.

// Federal: the lowest rate was cut from 15% to 14% effective July 1 2025,
// making the effective 2025 full-year rate 14.5%.
const FED_BRACKETS = [
    [0, 57375, 0.145],
    [57375, 114750, 0.205],
    [114750, 177882, 0.26],
    [177882, 253414, 0.29],
    [253414, Infinity, 0.33],
];
const FED_BPA = 16129;

const PROV_BRACKETS = {
    ON: [[0, 52886, 0.0505], [52886, 105775, 0.0915], [105775, 150000, 0.1116], [150000, 220000, 0.1216], [220000, Infinity, 0.1316]],
    BC: [[0, 49279, 0.0506], [49279, 98560, 0.077], [98560, 113158, 0.105], [113158, 137407, 0.1229], [137407, 186306, 0.147], [186306, 259829, 0.168], [259829, Infinity, 0.205]],
    AB: [[0, 60000, 0.08], [60000, 151234, 0.10], [151234, 181481, 0.12], [181481, 241974, 0.13], [241974, 362961, 0.14], [362961, Infinity, 0.15]],
    QC: [[0, 53255, 0.14], [53255, 106495, 0.19], [106495, 129590, 0.24], [129590, Infinity, 0.2575]],
    MB: [[0, 47564, 0.108], [47564, 101200, 0.1275], [101200, Infinity, 0.174]],
    SK: [[0, 53463, 0.105], [53463, 152750, 0.125], [152750, Infinity, 0.145]],
};
const PROV_BPA = { ON: 12747, BC: 12932, AB: 22323, QC: 18571, MB: 15780, SK: 18991 };

// CPP 2025: YMPE $71,300, basic exemption $3,500, 5.95%;
// CPP2: 4% on earnings between YMPE and YAMPE ($81,200).
const CPP_YMPE = 71300, CPP_EXEMPTION = 3500, CPP_RATE = 0.0595;
const CPP2_YAMPE = 81200, CPP2_RATE = 0.04;
// EI 2025: max insurable earnings $65,700 at 1.64%.
const EI_MAX_EARNINGS = 65700, EI_RATE = 0.0164;

function bracketTax(income, brackets) {
    let tax = 0, rem = income;
    for (const [low, high, rate] of brackets) {
        if (rem <= 0) break;
        const taxable = Math.min(rem, high - low);
        tax += taxable * rate;
        rem -= taxable;
    }
    return tax;
}

export function calculateCanadianTax(grossAnnual, province = 'ON') {
    if (!grossAnnual || grossAnnual <= 0) return null;

    const federalGross = bracketTax(grossAnnual, FED_BRACKETS);
    const federalBPACredit = Math.min(grossAnnual, FED_BPA) * FED_BRACKETS[0][2];
    const federal = Math.max(0, federalGross - federalBPACredit);

    const brackets = PROV_BRACKETS[province] || PROV_BRACKETS.ON;
    const bpa = PROV_BPA[province] || PROV_BPA.ON;
    const provGross = bracketTax(grossAnnual, brackets);
    const provBPACredit = Math.min(grossAnnual, bpa) * brackets[0][2];
    const provincial = Math.max(0, provGross - provBPACredit);

    const cppBase = Math.max(0, Math.min(grossAnnual, CPP_YMPE) - CPP_EXEMPTION) * CPP_RATE;
    const cpp2 = Math.max(0, Math.min(grossAnnual, CPP2_YAMPE) - CPP_YMPE) * CPP2_RATE;
    const cpp = cppBase + cpp2;
    const ei = Math.min(grossAnnual, EI_MAX_EARNINGS) * EI_RATE;

    const totalTax = federal + provincial + cpp + ei;
    return {
        grossAnnual: Math.round(grossAnnual),
        federal: Math.round(federal),
        provincial: Math.round(provincial),
        cpp: Math.round(cpp),
        ei: Math.round(ei),
        totalTax: Math.round(totalTax),
        netAnnual: Math.round(grossAnnual - totalTax),
        effectiveRate: Math.round((totalTax / grossAnnual) * 1000) / 10,
    };
}
