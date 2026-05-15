export function calculateCanadianTax(grossAnnual, province = 'ON') {
    if (!grossAnnual || grossAnnual <= 0) return null;
    // Federal brackets (2025/2026)
    const fedBrackets = [[0,55867,0.15],[55867,111733,0.205],[111733,154906,0.26],[154906,220000,0.29],[220000,Infinity,0.33]];
    let federal = 0, rem = grossAnnual;
    for (const [low,high,rate] of fedBrackets) { if(rem<=0)break; const t=Math.min(rem,high-low); federal+=t*rate; rem-=t; }
    const federalBPA = Math.min(grossAnnual, 15705) * 0.15;
    const federalNet = Math.max(0, federal - federalBPA);
    // Provincial simplified
    const provBrackets = {
        ON: [[0,51446,0.0505],[51446,102894,0.0915],[102894,150000,0.1116],[150000,220000,0.1216],[220000,Infinity,0.1316]],
        BC: [[0,45654,0.0506],[45654,91310,0.077],[91310,104835,0.105],[104835,127299,0.1229],[127299,172602,0.147],[172602,240716,0.168],[240716,Infinity,0.205]],
        AB: [[0,148269,0.10],[148269,177922,0.12],[177922,237230,0.13],[237230,355845,0.14],[355845,Infinity,0.15]],
        QC: [[0,51780,0.14],[51780,103545,0.19],[103545,126000,0.24],[126000,Infinity,0.2575]],
        MB: [[0,47000,0.108],[47000,100000,0.1275],[100000,Infinity,0.174]],
        SK: [[0,49720,0.105],[49720,142058,0.125],[142058,Infinity,0.145]],
    };
    const brackets = provBrackets[province] || provBrackets['ON'];
    let prov = 0; rem = grossAnnual;
    for (const [low,high,rate] of brackets) { if(rem<=0)break; const t=Math.min(rem,high-low); prov+=t*rate; rem-=t; }
    const provBPA = Math.min(grossAnnual, 11865) * (brackets[0][2]);
    const provNet = Math.max(0, prov - provBPA);
    // CPP
    const cpp = Math.min(Math.max(0, grossAnnual - 3500), 65000) * 0.0595;
    // EI
    const ei = Math.min(grossAnnual, 63200) * 0.0166;
    const totalTax = federalNet + provNet + cpp + ei;
    return {
        grossAnnual: Math.round(grossAnnual),
        federal: Math.round(federalNet), provincial: Math.round(provNet),
        cpp: Math.round(cpp), ei: Math.round(ei),
        totalTax: Math.round(totalTax),
        netAnnual: Math.round(grossAnnual - totalTax),
        effectiveRate: Math.round((totalTax / grossAnnual) * 1000) / 10
    };
}
