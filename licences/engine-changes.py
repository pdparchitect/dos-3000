"""Patches the JS glue of DOSBox-X (emulators 8.5.3, GPL-2.0): file dates and open flags in the tree, links for disk swapping,
and a message when a file is read or written, for the disk lamp.
Use: python3 engine-changes.py dist/wdosbox-x-jspi.js out.js   (dist from the npm package "emulators" 8.5.3)"""
import sys
s=open(sys.argv[1]).read()
def q(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
q('function fsTree(root,parent){','function fsTree(root,parent){const busy=new Set;for(const st of Module.FS.streams)if(st&&st.node&&(st.flags&3))busy.add(st.node);return fsTree2(root,parent,busy)}function fsTree2(root,parent,busy){')
q('node.nodes=null;node.size=fsNode.usedBytes}','if(fsNode.link!==undefined)continue;node.nodes=null;node.size=fsNode.usedBytes;node.mtime=+fsNode.mtime;node.busy=busy.has(fsNode)}')
q('if(folder){fsTree(fsNode.contents,node)}','if(folder){fsTree2(fsNode.contents,node,busy)}')
q('console.log("backend event",json);','')
q('default:Module.err("Unknown event: "+json)','case"noodle-fs":{const F=Module.FS,H="/home/web_user/";for(const o of message.ops){try{if(o[0]==="mkdir"){let p=H.slice(0,-1);for(const x of o[1].split("/")){p+="/"+x;try{F.mkdir(p)}catch(e){}}}else if(o[0]==="link"){try{F.unlink(H+o[2])}catch(e){}F.symlink(H+o[1],H+o[2])}else if(o[0]==="rmdir")F.rmdir(H+o[1]);else if(o[0]==="unlink")F.unlink(H+o[1])}catch(e){Module.warn("fs "+o.join(" ")+": "+(e.message||e.errno))}}break}default:Module.err("Unknown event: "+json)')
q('const parts=file.split("/");if(parts.length===0)','const stamp=file.split("\\u0001");const parts=stamp[0].split("/");if(parts.length===0)')
q('Module.FS.writeFile(path+"/"+filename,body)','Module.FS.writeFile(path+"/"+filename,body);if(stamp[1])Module.FS.lookupPath(path+"/"+filename).node.mtime=+stamp[1];if(stamp[0]==="noodle-fs.json")Module.onBackendEvent(new TextDecoder().decode(body))')
q('doReadv=(stream,iov,iovcnt,offset)=>{','diskTouch=stream=>{if(stream.tty)return;const t=Date.now();if(t-(Module.diskAt||0)>45){Module.diskAt=t;Module.sendMessage("ws-log",{tag:"disk",message:""})}},doReadv=(stream,iov,iovcnt,offset)=>{diskTouch(stream);')
q('doWritev=(stream,iov,iovcnt,offset)=>{','doWritev=(stream,iov,iovcnt,offset)=>{diskTouch(stream);')
open(sys.argv[2],'w').write(s); print('patched')
