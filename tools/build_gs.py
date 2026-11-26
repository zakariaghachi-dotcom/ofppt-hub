import sys,re
key=open(sys.argv[1]).read().strip()
t=open('tools/Code.template.gs').read()
ops=open('ops.js').read().replace("if (typeof module !== 'undefined') module.exports = HubOps;","")
open(sys.argv[2],'w').write(t.replace('__KEY__',key).replace('__OPS__',ops))
