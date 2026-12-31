"""Bake Rowan's north walk. Emit material IDs, lighting and local normals for the JS painter."""
import sys
import json
import numpy as np
from spritekiln import render, sdf, fast
from math import sin, cos

unit = 32
light = render.Light(dir=(-.7, 1, .45), ambient=.18, rim_strength=.48)


def point(x, y, z):
    return np.array([x, y, z], float)/unit


def egg(center, radii, tilt=0):
    return sdf.ellipsoid(point(*center), point(*radii), sdf.rot_z(tilt))


def link(a, b, r, end):
    return sdf.round_cone(point(*a), point(*b), r/unit, end/unit)


def box(center, half, angle=0, radius=1):
    return sdf.box(point(*center), point(*half), sdf.rot_z(angle), round_=radius/unit)


def build(m):
    groups = []
    ids = [0]

    def part(code, *prims):
        groups.append(sdf.Group(str(code), str(code), list(prims), k=.65/unit, line=False))
        ids.insert(-1, code)

    # All joint targets come from the same world-space stride as A and C.
    for leg in m['limbs']:
        hip, knee, ankle, toe, heel, shoulder, elbow, hand = [
            np.array(leg[k]) for k in
            ('hip','knee','ankle','toe','heel','shoulder','elbow','hand')]
        part(1, link(hip, knee, 4.65, 3.8), link(knee, ankle, 3.85, 2.85))
        cuff = ankle + (knee-ankle)*.47
        up = np.array([0.,1.,0.])
        part(2, link(cuff, ankle, 4.0, 3.2),
             link(heel+up*2.7,toe+up*2.3,3.2,2.95))
        part(3, link(heel+up*1.35,toe+up*1.35,3.28,3.05))
        part(4, link(shoulder, elbow, 4.5, 3.6), link(elbow, hand, 3.7, 2.85))
        part(5, egg(hand, (2.6, 3.2, 2.9)))
        if leg['side'] > 0:
            x,y,z = m['lamp']
            part(6, link(hand,(x-2.8,y+3.6,z),.65,.55),link(hand,(x+2.8,y+3.6,z),.65,.55),
                 box((x,y+3.6,z),(3.8,1,3)),box((x,y-3.6,z),(3.8,1,3)))
            part(7,box((x,y,z),(3.25,3,2.7),radius=.6))
    # Opposite rotations at the shoulder girdle and the belt. The hood
    # follows the path without turning all the way with each stride.
    def body(x,y,z):
        weight = np.clip((y-39)/15,0,1)
        a = m['angle'] if y>61 else m['pelvis']*(1-weight)+m['chest']*weight
        center = np.array(m['hips'])*(1-weight)+np.array(m['trunk'])*weight
        return (center[0]+x*cos(a)-z*sin(a), center[1]+y-37.5-17.9*weight,
                center[2]+z*cos(a)+x*sin(a))
    t = m['t']
    hem = m['hem']
    part(8, egg(body(0,44,0),(10,13,7)),
         link(body(0,42,0),body(-.8,33,0),8,10),
         *[link(body(x*.5,40,4),body(x+hem,28+cos(t+x*.24),7+1.25*sin(t+x*.2)),4,4.4)
           for x in (-9,-4,3,8)])
    part(9,egg(body(0,53,0),(16.4,8.5,10),-.07*sin(t)))
    bag = body(-8,39+.7*sin(2*t-.4),10.5)
    part(10,box(bag,(5.5,4.7,2.2),-.14+.08*sin(t-.5)))
    part(11,link(body(-6,43,12),body(7,58,8),1.25,1.3))
    part(12,egg(body(0,66,-.8),(9.8,12.4,10.3),.08*sin(t)),
         egg(body(0,61,1),(11,6.2,10.6)),
         link(body(0,72,2),body(-3,78,2),6,1.3))
    part(13,egg(body(0,60,2),(11.3,4,11),.07*sin(t)))
    a=body(-6,60,12)
    b=body(-18,55+1.4*sin(2*t),12)
    part(14,link(a,b,3.2,2.5),link(b,body(-29,55+m['scarf'],13),2.5,.7),
         link(b,body(-26,49+2*sin(2*t-2),13),2,.5))
    return groups,np.array(ids,dtype=np.uint8)


for motion in json.load(sys.stdin):
    parts, codes = build(motion)
    pitch = motion['pitch']
    camera = render.Camera(size=88, scale=1/unit, pitch=np.degrees(pitch),
                           center=(0, 37 / unit / cos(pitch), 0), supersample=2)
    samples = fast.render(render.Scene(parts),camera,light)
    gb = render.to_gbuffer(samples,len(parts),camera)
    shade = render.shade(gb,camera,light)
    data = np.stack((codes[gb.gid],shade*255,gb.normal[:,:,0]*100+128,gb.normal[:,:,1]*100+128),axis=2)
    sys.stdout.buffer.write(data[:,4:84].astype('uint8').tobytes())
