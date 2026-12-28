// Run: node --test tests/speech.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { vowelled } from "../site/js/speech.js";
import { CATALOG, defaults } from "../site/js/content.js";
const plain = s => s.replace(/[\u064B-\u0652«»]/g, "");
test("every built-in task and reward has a fully vowelled sentence", () => {
  for (const x of [...CATALOG, ...defaults().rewards]) {
    const v = vowelled(x.ar); assert.notEqual(v, x.ar, x.ar);
    if (!/\d/.test(x.ar)) assert.equal(plain(v), plain(x.ar));
    for (const w of v.split(" ")) assert.match(w, /[\u064B-\u0652]/, x.ar + " -> " + w);
    assert.ok(!/\d/.test(v));
  }
});
test("what parents type: known words get vowels, letters never change", () => {
  for (const [a, b] of [["أطعم القطة", "أُطْعِمُ الْقِطَّة"], ["اطعم القطه", "أُطْعِمُ الْقِطَّة"], ["أساعد أمي في المطبخ", "أُسَاعِدُ أُمِّي فِي الْمَطْبَخ"], ["أرتب شنطتي", "أُرَتِّبُ شَنْطَتِي"], ["أغسل الصحون", "أَغْسِلُ الصُّحُون"], ["ألعب بالكرة", "أَلْعَبُ بِالْكُرَة"], ["أجهز للمدرسة", "أُجَهِّزُ لِلْمَدْرَسَة"], ["أقرأ وأكتب", "أَقْرَأُ وَأَكْتُبُ"], ["أصلي العشاء", "أُصَلِّي الْعِشَاء"], ["أتناول العشاء", "أَتَنَاوَلُ الْعَشَاء"], ["أحل واجب الرياضيات", "أَحُلُّ وَاجِبَ الرِّيَاضِيَّات"], ["أرتب شنطة المدرسة", "أُرَتِّبُ شَنْطَةَ الْمَدْرَسَة"], ["أكتب كلمات الدرس", "أَكْتُبُ كَلِمَاتِ الدَّرْس"], ["زعفران خارق", "زعفران خارق"], ["أَطْعَمَ القطة", "أَطْعَمَ الْقِطَّة"], ["Read 5 pages", "Read 5 pages"]]) assert.equal(vowelled(a), b.normalize("NFC"));
});
