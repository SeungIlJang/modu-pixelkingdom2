/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).
   판마다의 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */
(function () {
  const PK = (window.PK = window.PK || {});
  PK.TUNING = { "1": { "hpTune": 1.874, "goldMul": 1.157, "bossMul": 0.169 }, "2": { "hpTune": 1.308, "goldMul": 1.186 }, "3": { "hpTune": 2.67, "goldMul": 1.117 }, "4": { "hpTune": 2.256, "goldMul": 1.152 }, "5": { "hpTune": 1.777, "goldMul": 1.458 }, "6": { "hpTune": 1.647, "goldMul": 1.428, "bossMul": 0.208 }, "7": { "hpTune": 2.614, "goldMul": 1.36, "bossMul": 0.223 }, "8": { "hpTune": 2.678, "goldMul": 1.423 }, "9": { "hpTune": 2.178, "goldMul": 1.361, "bossMul": 0.144 }, "10": { "hpTune": 2.441, "goldMul": 1.51, "bossMul": 0.138 }, "11": { "hpTune": 1.796, "goldMul": 1.5, "bossMul": 0.427 }, "12": { "hpTune": 1.156, "goldMul": 1.066 }, "13": { "hpTune": 1.785, "goldMul": 1.461 } };
  for (const st of PK.STAGES) {
    const t = PK.TUNING[st.id];
    if (!t) continue;
    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;
  }
})();
