import bpy as b,math,random,os
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
random.seed(24)
base=Path(__file__).resolve().parent
game=base.parent/'public'/'models'
def clear():
 b.ops.wm.read_factory_settings(use_empty=True)
 global mats,parts,bones
 parts={};mats={};bones={}
 for name,hx in zip("skin dark hair eye linen amber silk border pants leather gold stone shade trim deep leaf moss flame red".split(),"a35939 773e29 201920 f1c498 f0d389 ef681b b63613 ffba38 55352b 402522 e3a543 998070 62564c bfa98c 433d34 40642d 729338 ffa724 a32d1b".split()):
  m=b.data.materials.new(name);m.use_nodes=True
  p=m.node_tree.nodes.get("Principled BSDF")
  col=[(int(hx[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
  p.inputs["Base Color"].default_value=col;m.diffuse_color=col
  if name=='gold':p.inputs['Metallic'].default_value=.7
  if name=='flame':
   p.inputs['Emission Color'].default_value=col;p.inputs['Emission Strength'].default_value=6
  mats[name]=m
def bone(name,head,tail,parent=None):bones[name]=(head,tail,parent)
def mesh(v,f,mat,j='',smooth=True):
 obj=parts.get(j)
 if not obj:
  obj=[[],[],[],[],[]];parts[j]=obj
 a,g,ms,ids,sm=obj
 if mat not in ms:ms.append(mat)
 for face in f:
  g.append([i+len(a) for i in face]);ids.append(ms.index(mat));sm.append(smooth)
 a.extend(v)
def tube(profiles,mat,j='',n=20,fold=0,smooth=True):
 if j and bones:n=int(n*1.18)
 v=[];f=[]
 for a,p in enumerate(profiles):
  z,x,y,r,d=p
  for i in range(n):
   u=i*2*pi/n
   m=1+fold*(sin(8*u+z*3)+.32*sin(15*u-z*2))
   v.append((x+r*m*cos(u),y+d*m*sin(u),z))
   if a:
    q=(a-1)*n+i;t=(a-1)*n+(i+1)%n
    f.append((q,t,t+n,q+n))
 f.extend([list(reversed(range(n))),list(range(len(v)-n,len(v)))])
 mesh(v,f,mat,j,smooth)
def ball(x,y,z,r,d,h,mat,j='',n=14):
 tube([(z+h*sin(a),x,y,max(.0001,r*cos(a)),max(.0001,d*cos(a))) for a in [pi*(i/(n//2)-.5) for i in range(n//2+1)]],mat,j,n)
def box(x,y,z,w,d,h,mat,j=''):
 mesh([(x+a*w/2,y+c*d/2,z+e*h/2) for e in [-1,1] for a,c in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat,j,False)
def disk(z,h,r,mat,n=16,x=0,y=0,top=None):
 tube([(z,x,y,r,r),(z+h,x,y,top if top!=None else r,top if top!=None else r)],mat,n=n,smooth=n>12)
def export(name,sub):
 arm=None
 if bones:
  rig=b.data.armatures.new('Arjun')
  arm=b.data.objects.new('Pilgrim',rig);b.context.collection.objects.link(arm)
  b.context.view_layer.objects.active=arm
  b.ops.object.mode_set(mode='EDIT')
  for key,(head,tail,parent) in bones.items():
   a=rig.edit_bones.new(key);a.head=head;a.tail=tail
   if parent:a.parent=rig.edit_bones[parent]
  b.ops.object.mode_set(mode='OBJECT')
 for joint,(v,f,ms,ids,sm) in parts.items():
  m=b.data.meshes.new(joint or name);m.from_pydata(v,[],f);m.update()
  ob=b.data.objects.new(joint+' mesh' if joint else name,m);b.context.collection.objects.link(ob)
  for mat in ms:m.materials.append(mats[mat])
  uv=m.uv_layers.new()
  for p,mi,s in zip(m.polygons,ids,sm):
   p.material_index=mi;p.use_smooth=s
   for l in p.loop_indices:
    x,y,z=v[m.loops[l].vertex_index];uv.data[l].uv=(.5+math.atan2(y,x)/(2*pi),z*.5)
  if arm:
   ob.parent=arm;ob.vertex_groups.new(name=joint).add(list(range(len(v))),1,'REPLACE')
   ob.modifiers.new('Body','ARMATURE').object=arm
  elif sub=='Architecture':
   mod=ob.modifiers.new('Worn edges','BEVEL');mod.width=.016;mod.segments=1
 if arm:
  print('character triangles',sum(sum(len(poly.vertices)-2 for poly in ob.data.polygons) for ob in b.context.scene.objects if ob.type=='MESH'))
  for key,angle in [('thighL',.6),('thighR',-.6),('armL',-.5),('armR',.5),('shinR',.65),('shinL',.65)]:
   p=arm.pose.bones[key];p.rotation_mode='XYZ'
   for frame,fac in [(1,1),(9,0),(17,-1),(25,0),(33,1)]:
    p.rotation_euler.x=angle*(max(0,fac if key.endswith('L') else -fac) if key.startswith('shin') else fac)
    p.keyframe_insert(data_path='rotation_euler',frame=frame)
  b.context.scene.frame_end=33;b.context.scene.frame_set(9)
  arm.animation_data.action.name='Stride Study'
 (base/sub).mkdir(exist_ok=True)
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(base/sub/(name+'.blend')),compress=True)
 b.ops.export_scene.gltf(filepath=str(game/(name+'.glb')),export_apply=True,export_animations=False)
clear()
bone('hip',(0,0,.92),(0,0,1.08))
bone('chest',(0,0,1.08),(0,0,1.49),'hip')
bone('head',(0,0,1.49),(0,0,1.78),'chest')
def body(profile,m,j,fold=0):tube([(z,0,0,x,y) for z,x,y in profile],m,j,40,fold)
body([(.81,.168,.122),(.86,.19,.137),(.98,.158,.116),(1.1,.151,.108)],'pants','hip',.04)
body([(1.0,.154,.12),(1.09,.161,.124),(1.18,.15,.104),(1.28,.177,.118),(1.38,.212,.134),(1.44,.222,.107),(1.48,.16,.09),(1.52,.065,.058)],'silk','chest',.023)
body([(.947,.183,.14),(1.015,.17,.134),(1.053,.175,.137),(1.067,.16,.13)],'amber','hip',.035)
for z in [.96,.99,1.046]:body([(z,.18,.142),(z+.009,.18,.142)],'border','hip')
body([(1.47,.067,.067),(1.6,.055,.064)],'skin','head')
for i in range(3):ball(0,0,1.48+i*.019,.14-i*.012,.118,.039,'amber' if i!=1 else 'border','chest',28)
for i in range(33):
 a=i*2*pi/33
 ball(.144*sin(a),.124*cos(a),1.43-.05*abs(cos(a)),.009,.009,.009,'leather','chest',8)
tube([(1.55,0,.043,.045,.05),(1.57,0,.023,.069,.078),(1.63,0,0,.087,.096),(1.7,0,0,.089,.099),(1.75,0,-.012,.082,.086),(1.79,0,-.009,.04,.038)],'skin','head',36)
ball(0,.095,1.636,.016,.019,.034,'skin','head')
for side in [-1,1]:
 ball(side*.087,0,1.63,.014,.018,.029,'skin','head')
 ball(side*.037,.09,1.663,.018,.006,.006,'eye','head')
 ball(side*.036,.095,1.663,.006,.004,.006,'hair','head')
 ball(side*.038,.09,1.677,.023,.005,.005,'hair','head')
 ball(side*.085,0,1.602,.006,.006,.009,'gold','head')
ball(0,.098,1.598,.026,.006,.005,'dark','head')
ball(0,.098,1.697,.005,.003,.019,'red','head')
ball(0,-.036,1.702,.097,.091,.102,'hair','head',28)
for i in range(42):
 a=2*pi*i/42
 ball(.07*cos(a),-.012+.078*sin(a),1.737+.017*sin(a)+random.uniform(-.01,.01),.027,.031,.046,'hair','head',12)
ball(0,-.122,1.748,.069,.062,.056,'hair','head',20)
for side in [-1,1]:
 s='L' if side<0 else 'R';x=.098*side
 thigh='thigh'+s;shin='shin'+s;foot='foot'+s;arm='arm'+s;elbow='elbow'+s;hand='hand'+s
 bone(thigh,(x,0,.908),(x,.014,.504),'hip');bone(shin,(x,.014,.504),(x,0,.106),thigh);bone(foot,(x,0,.106),(x,.15,.06),shin)
 tube([(z,x,y,r,d) for z,y,r,d in [(.438,.01,.071,.073),(.51,.01,.087,.091),(.55,0,.082,.093),(.67,0,.095,.119),(.79,0,.104,.13),(.88,0,.098,.121),(.945,0,.061,.076)]],'pants',thigh,40,.046)
 tube([(z,x,y,r,d) for z,y,r,d in [(.078,0,.031,.043),(.18,0,.037,.042),(.31,-.017,.054,.068),(.41,-.01,.059,.076),(.49,.01,.056,.059),(.53,.012,.048,.053)]],'skin',shin,28)
 for a in range(7):
  z=.15+a*.025;r=.046+.003*a
  tube([(z,x,-.01,r,r*1.2),(z+.032,x,-.01,r+.004,r*1.25)],'leather' if a%3 else 'dark',shin,20)
 for z in [.44,.468]:tube([(z,x,.01,.077,.082),(z+.012,x,.01,.078,.083)],'amber',thigh,32,.03)
 ball(x,.058,.032,.056,.129,.028,'leather',foot,24);ball(x,.049,.067,.052,.112,.048,'skin',foot,22)
 ball(x,.08,.072,.054,.052,.046,'leather',foot,22)
 x=.221*side
 bone(arm,(x,0,1.402),(x,0,1.119),'chest');bone(elbow,(x,0,1.119),(x,.016,.87),arm);bone(hand,(x,.016,.87),(x,.02,.728),elbow)
 tube([(z,x,0,r,r*1.13) for z,r in [(1.08,.033),(1.12,.042),(1.24,.056),(1.31,.058),(1.39,.071),(1.443,.05),(1.456,.019)]],'skin',arm,28)
 tube([(z,x,0,r,r*1.13) for z,r in [(1.28,.067),(1.31,.068),(1.39,.078),(1.44,.065),(1.466,.022)]],'silk',arm,32,.035)
 tube([(1.28,x,0,.07,.079),(1.3,x,0,.071,.08)],'border',arm,28)
 tube([(z,x,.008,r,r*1.2) for z,r in [(.845,.028),(.91,.032),(1.032,.049),(1.10,.046),(1.15,.032)]],'skin',elbow,28)
 for a in range(6):
  z=.882+a*.01
  tube([(z,x,.01,.037,.047),(z+.01,x,.01,.037,.047)],'gold' if a%3==0 else 'leather',elbow,18)
 ball(x,.012,.816,.034,.044,.066,'skin',hand,16)
 for a in range(4):ball(x,.02+(a-1.5)*.018,.758,.013,.01,.04,'skin',hand,12)
 ball(x-.019*side,.055,.81,.016,.015,.045,'skin',hand)
bone("scarf",(-.116,-.082,1.48),(-.11,-.19,1.08),"chest")
tube([(.79,.14,-.189,.079,.014),(.99,.07,-.178,.092,.022),(1.2,-.03,-.144,.088,.022),(1.43,-.114,-.121,.09,.033),(1.51,-.115,-.076,.079,.04)],"amber","scarf",44,.04)
tube([(.82,.131,-.19,.08,.017),(.84,.124,-.19,.081,.017)],"border","scarf",32)
export("arjun","Characters")
clear()
for z,w,h in [(0,1.28,.22),(.22,1.12,.19),(.43,1.0,.14),(.57,.87,.8),(1.37,1,.13),(1.5,.9,.09),(3.6,.88,.15),(3.75,1.06,.21),(3.96,1.28,.16),(4.12,1.56,.25)]:
 box(0,0,z+h/2,w,w,h,'stone' if w<1 else 'trim')
disk(1.59,2.04,.43,'stone',12,top=.369)
for z in [1.62,1.76,3.26,3.42,3.55]:disk(z,.07,.48,'shade' if z==1.76 else 'trim',16)
for i in range(12):
 a=i*2*pi/12
 ball(.386*cos(a),.386*sin(a),2.58,.055,.055,.72,'trim',n=8)
 ball(.46*cos(a),.46*sin(a),3.75,.116,.116,.22,'stone',n=8)
for i in range(4):
 a=i*pi/2
 ball(.43*cos(a),.43*sin(a),.97,.09,.09,.27,'trim',n=8)
export('pillar','Architecture')
clear()
for i in range(7):
 r=4.15-i*.44;z=i*1.34
 for h,k,d,m in [(0,0,.27,'shade'),(.27,-.4,.75,'stone'),(1.02,-.12,.15,'trim'),(1.17,0,.17,'stone')]:
  box(0,0,z+h+d*.5,(r+k)*2,(r+k)*2,d,m)
 count=9-i
 for side in range(4):
  for q in range(count):
   x=(q-(count-1)/2)*(r-.44)*2/count;y=r-.32
   if side%2:x,y=y,x
   if side>=2:x=-x;y=-y
   box(x,y,z+.64,.42,.42,.74,'trim')
   disk(z+.96,.4,.36,'stone',8,x,y,.045)
for z,r,h in [(9.38,1.53,.28),(9.66,1.31,.26),(9.92,1.14,.36),(10.28,.93,.38),(10.66,.58,.28),(10.94,.32,.58),(11.52,.25,.48)]:
 disk(z,h,r,'gold' if z>10 else 'trim',20,top=r*.72)
export('vimana','Architecture')
clear()
for z,r,h,t in [(0,.28,.06,.24),(.06,.24,.09,.12),(.15,.1,.55,.055),(.7,.1,.08,.14),(.78,.09,.13,.28),(.91,.3,.035,.28)]:
 disk(z,h,r,'gold',24,top=t)
for z in [.24,.56,.68]:disk(z,.035,.12,'gold')
ball(0,0,1.06,.057,.057,.144,'flame')
export('diya','Props')
clear()
for z,r,h,t in [(0,.35,.05,.35),(.05,.33,.13,.23),(.18,.23,.34,.152),(.52,.15,.1,.065),(.62,.068,.15,.04)]:disk(z,h,r,'gold',24,top=t)
ball(0,0,-.028,.064,.064,.1,'shade')
export('bell','Props')
clear()
for i in range(16):
 a=i*pi/8;c=cos(a);s=sin(a);r=random.uniform(2,5)
 tube([(-.6,c*2,s*2,.37,.47),(.44,c,s,.43,.44),(2,.54*c,.54*s,.32,.37),(4,.65*c,.65*s,.34,.39),(5.7,c*r*.67,s*r*.67,.27,.31),(7,c*r,s*r,.12,.16)],'deep',n=10)
 for j in range(5):
  x=c*r+random.uniform(-1.5,1.5);y=s*r+random.uniform(-1.5,1.5)
  ball(x,y,random.uniform(6.6,8.8),random.uniform(1.4,2.8),1.9,random.uniform(.85,1.7),random.choice(['leaf','leaf','moss']),'',8)
  if j<3:tube([(random.uniform(-1,5),x+.1,y,.025,.025),(4.7,x-.09,y,.04,.04),(7.7,x,y,.056,.056)],'deep',n=5)
export('banyan','Environments')

