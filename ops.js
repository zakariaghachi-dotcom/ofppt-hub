/* OFPPT Hub — operations engine. The SAME code runs in the app (optimistic local apply)
   and in the Apps Script (authoritative apply on Drive). Keep it plain ES2017, no DOM. */
var HubOps = (function () {
  function match(item, m) { for (var k in m) if (item == null || item[k] !== m[k]) return false; return true; }
  // path segments: "key" for objects, {field:value} to find an item in an array, number for index
  function walk(root, path, create, leafArray) {
    var cur = root;
    for (var i = 0; i < path.length; i++) {
      var seg = path[i];
      if (cur == null) return null;
      if (typeof seg === 'object') {
        if (!Array.isArray(cur)) return null;
        var found = null;
        for (var j = 0; j < cur.length; j++) if (match(cur[j], seg)) { found = cur[j]; break; }
        if (!found) { if (!create) return null; found = JSON.parse(JSON.stringify(seg)); cur.push(found); }
        cur = found;
      } else {
        if (cur[seg] === undefined || cur[seg] === null) { if (!create) return cur[seg] === undefined ? null : cur[seg]; cur[seg] = (typeof path[i + 1] === 'object' || (leafArray && i === path.length - 1)) ? [] : {}; }
        cur = cur[seg];
      }
    }
    return cur;
  }
  function apply(data, op) {
    var g, s, a, parent, arr, i;
    switch (op.type) {
      case 'sessionDone':
        g = walk(data, ['groups', { id: op.group }]); s = g && walk(g, ['sessions', { n: op.n }]); if (!s) return false;
        s.doneDate = op.date; s.doneHours = op.hours; s.absents = op.absents || [];
        if (op.content) s.contentDone = op.content; if (op.notes) s.notes = op.notes; return true;
      case 'sessionUndo':
        g = walk(data, ['groups', { id: op.group }]); s = g && walk(g, ['sessions', { n: op.n }]); if (!s) return false;
        s.doneDate = ''; s.doneHours = null; s.absents = []; return true;
      case 'assessmentField':
        g = walk(data, ['groups', { id: op.group }]); a = g && walk(g, ['assessments', { type: op.assessment }]); if (!a) return false;
        a[op.field] = op.value; return true;
      case 'set': // {path:[...], value}
        parent = walk(data, op.path.slice(0, -1), true); if (parent == null) return false;
        parent[op.path[op.path.length - 1]] = op.value; return true;
      case 'merge': // shallow-merge fields into the object at path (created if missing)
        parent = walk(data, op.path, true); if (parent == null || typeof parent !== 'object') return false;
        for (var k in op.value) parent[k] = op.value[k]; return true;
      case 'upsert': // {path: array path, match:{id:..}, value:{...}} merge into matching item or append
        arr = walk(data, op.path, true, true); if (!Array.isArray(arr)) return false;
        for (i = 0; i < arr.length; i++) if (match(arr[i], op.match)) { for (var k2 in op.value) arr[i][k2] = op.value[k2]; return true; }
        var item = {}; for (var k3 in op.match) item[k3] = op.match[k3]; for (var k4 in op.value) item[k4] = op.value[k4]; arr.push(item); return true;
      case 'remove': // {path: array path, match}
        arr = walk(data, op.path); if (!Array.isArray(arr)) return false;
        for (i = arr.length - 1; i >= 0; i--) if (match(arr[i], op.match)) arr.splice(i, 1); return true;
      case 'replace': // whole data (Claude only); keeps the log
        var log = data.log || []; for (var k5 in data) delete data[k5]; for (var k6 in op.value) data[k6] = op.value[k6]; data.log = log; return true;
    }
    return false;
  }
  return { apply: apply, walk: walk };
})();
if (typeof module !== 'undefined') module.exports = HubOps;
