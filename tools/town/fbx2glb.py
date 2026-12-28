import bpy,sys,os,glob,re
def go(src,dst):
    os.makedirs(dst,exist_ok=True)
    for f in sorted(glob.glob(src+'/**/*.fbx',recursive=True)):
        n=re.sub(r'[^a-z0-9]+','-',os.path.basename(f)[:-4].strip().lower()).strip('-')
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)
        for o in list(bpy.data.objects):
            if o.type!='MESH': bpy.data.objects.remove(o) if o.type in('LIGHT','CAMERA') else None
        bpy.ops.export_scene.gltf(filepath=f'{dst}/{n}.glb',export_format='GLB',export_animations=False)
for i in range(1,len(sys.argv),2): go(sys.argv[i],sys.argv[i+1])
