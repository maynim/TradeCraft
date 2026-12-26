const icons={
atlas:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v6m0 7v3m6-14v3m0 7v6M6 14l4-3 4 2 4-4',
waystone:'M12 2 4 7v10l8 5 8-5V7L12 2Zm0 4 4 6-4 6-4-6 4-6Zm-8 1 4 5m8 0 4-5',
tablet:'M5 4l11-2 3 3v15l-12 2-2-3V4Zm4 4 6-1m-6 5 6-1m-6 5 3-.5',
map_tier:'M3 8l9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5',
map_packsize:'M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6 20v-2a6 6 0 0 1 12 0v2M5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 19v-1q0-3 3-4m17 5v-1q0-3-3-4',
map_iir:'M3 9l5-6h8l5 6-9 12L3 9Zm0 0h18m-9 12L9 9l3-6 3 6-3 12',
map_magic_monsters:'M3 4l4 4 5-4 5 4 4-4-2 11-7 6-7-6L3 4Zm4 7 3 2m7-2-3 2',
map_rare_monsters:'M3 5l5 5 4-7 4 7 5-5-3 12H6L3 5Zm3 15h12',
map_bonus:'M12 2l6 9a7 7 0 1 1-12 0l6-9Zm-3 12q0 3 3 3',
map_revives:'M5 6a9 9 0 1 1-2 9M5 2v5h5m2 2v7m-3.5-3.5h7',
delirious:'M3 12a9 9 0 1 1 9 9 7 7 0 1 1 7-7 5 5 0 1 1-5-5 3 3 0 1 1-3 3',
uses:'M5 3h14M5 21h14M7 3v5l5 4 5-4V3m0 18v-5l-5-4-5 4v5',
shield:'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5L12 2Zm0 4-5 2v3c0 3 2 5.5 5 7 3-1.5 5-4 5-7V8l-5-2Zm0 0v12',
buckler:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 5v1m0 12v1M5 12h1m12 0h1',
focus:'M12 2 7 9l5 7 5-7-5-7Zm0 0v14M3 8l2 8 7 4 7-4 2-8M12 20v2',
block:'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5l-8-3Zm-4 9 3 3 5-6',
coin:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0zM12 6v12M8.5 10 12 7l3.5 3M5.5 11v2m13-2v2',
tree:'M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm-8-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm16 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm-8-8v12m-6-6 6 4 6-4M5 10l5-5m4 0 5 5',
ar:'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5L12 2zm0 4v12',
ev:'M3 9h12a3 3 0 1 0-3-3M2 13h17a2.5 2.5 0 1 1-2.5 2.5M5 17h5a2 2 0 1 1-2 2',
es:'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5L12 2zm1 4-4 6h6l-4 5',
ward:'m12 2 8 5v10l-8 5-8-5V7l8-5zm0 4 4 6-4 6-4-6 4-6z',
dps:'M3 21 8 16m-3-3 6 6m-4-4L16 4l5-1-1 5L9 17',
pdps:'m4 20 13-13m-4-3 7 7M10 7l4-5 8 8-5 4-7-7zM3 18l3 3',
edps:'M12 2c1 6-6 6-4 12-2-1-3-3-3-4-4 9 4 12 7 12a8 8 0 0 0 6-13c0 1 0 2-1 3 0-5-3-9-5-10zm0 11c0 3-4 4-2 8m4 0c2-3-1-5-2-8',
aps:'m14 2-11 12h8l-1 8 11-13h-8l1-7z',
crit:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
gloves:'M7 21v-3L3 11a1.5 1.5 0 0 1 2.5-1.6L8 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v5l-2 6v3zM7 18h11',
boots:'M4 3h10l-1 9 3 2 4 1q2 .5 2 3v2H11l-2-1v1H3v-6l1-3zM4 6h9.5M3 17h18M10 9h3M10 12h3',
helmet:'M3 11a9 9 0 0 1 18 0v7l-6 4v-8l4-2v-2l-7 2-7-2v2l4 2v8l-6-4zM12 2v6m0 4v5',
bodyArmour:'m3 5 5-3q4 6 8 0l5 3-2 6-1 8-6 3-6-3-1-8zM8 2l-3 9 7 3 7-3-3-9m-4 12v8m-6-7 6 3 6-3',
bow:'M3 4c8-1 17 8 17 17L4 20 3 4Zm0 17L21 3m-6 1 6-1-1 6M4 16v4h4',
crossbow:'m3 19 2 2 11-13-11 9-2 2ZM5 4c7-1 16 8 15 15L5 4Zm5 10 10-10m-4 0h4v4M5 4l3 12 12 3',
dagger:'m9 12 8-8 4-1-1 5-8 7m-6-5 8 8m-6-4-5 5 2 2 5-5',
sword:'M8 13 17 3l4-1-1 5-9 9m-6-5 8 8m-5-4-5 5m0-2 3 3',
greatsword:'m8 12 9-10 5 0-1 5-10 9m-6-7 1 3 6 6 3 1M9 15l-6 6m-1-2 3 3m7-11 6-6',
mace:'m3 19 2 2 10-10-2-2L3 19ZM10 7l7 7 4-4-1-6-6-1-4 4Zm4-4 7 7m-6-5-4 3m8 1-3 4',
maul:'m3 20 2 2 10-11-2-2L3 20Zm8-18 10 10-4 5L7 7l4-5Zm-2 7 4-5m2 11 4-5',
spear:'M3 21 16 8m-3 3-1-4 10-5-5 10-4-1ZM6 16l2 2m0-4 2 2',
wand:'M3 20 14 9l1 1L4 22l-1-2ZM17 2l1.2 3L21 6l-2.8 1L17 10l-1-3-3-1 3-1 1-3ZM8 4v4M6 6h4m8 7v4m-2-2h4',
sceptre:'m4 20 10-10m-6 2 4 4m-2-8 1-6 4 3 3-3 1 4 3 1-3 5-5 1-4-5ZM3 19l2 2',
staff:'M4 22 15 8c-5-1-4-7 1-6 6 0 7 9 0 9M6 16l3 2M16 5l1 1',
quarterstaff:'M2 19 19 2l3 3L5 22l-3-3Zm3-3 3 3m8-14 3 3M8 13l3 3m2-8 3 3',
talisman:'M4 3 9 6h6l5-3-1 8-3 4-1 5-3 2-3-2-1-5-3-4-1-8ZM8 10l2 2m6-2-2 2m-3 5h2M12 6v3',
trap:'M2 11l4 4 2-6 4 6 4-6 2 6 4-4-3 8H5l-3-8Zm4 8-2 2m14-2 2 2M8 5l4-3 4 3m-4-3v7',
quiver:'M8 7l9 4-6 10-2 1-4-2v-2L8 7Zm-1 3 8.5 3.8M10 8l2-6m-2 1 1 2 2-1M14 9l5-7m-2 0v3h3M16 11l5-4',
belt:'M2 9h6m8 0h6v6h-6m-8 0H2V9m8-2h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm2 5h4m3 0h.1',
amulet:'M3 2q2 6 9 10 7-4 9-10M12 12l5 4-5 6-5-6zM12 15v3',
ring:'M8 5l2-3h4l2 3-4 4zM8 5h8M8 7a8 8 0 1 0 8 0M9 10a5.5 5.5 0 1 0 6 0',
plus:'M12 5v14M5 12h14',check:'m4 12 5 5L20 6',x:'M6 6l12 12M6 18 18 6',
search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
link:'M9 15l6-6M10 6l2-2a5.66 5.66 0 0 1 8 8l-3 3M14 18l-2 2a5.66 5.66 0 0 1-8-8l3-3',
book:'M6 3h12v18l-6-4-6 4z',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.1',
undo:'M4 10a8.3 8.3 0 1 1 .8 7M4 4v6h6',ext:'M10 5H5v14h14v-5M13 3h8v8M21 3 10 14',
copy:'M9 9h11v12H9zM15 6V3H4v12h2',filter:'M3 7h5m5 0h8M3 17h10m5 0h3M8 5h5v4H8zM13 15h5v4h-5z',
star:'M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10Z',
save:'M5 3h14v18l-7-4-7 4zM9 9h6m-3-3v6',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
down:'m6 9 6 6 6-6',flag:'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0',
gem:'M3 9 8 3h8l5 6-9 12ZM3 9h18M12 21 9 9l3-6 3 6-3 12'
};
function icon(k){return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'}
export {icon, jewel}
function jewel(i){
 let hull=[
 [[50,4],[79,15],[93,41],[84,71],[50,96],[16,71],[7,41],[21,15]],
 [[31,5],[69,5],[86,21],[86,77],[69,94],[31,94],[14,77],[14,21]],
 [[50,2],[77,21],[92,52],[76,80],[50,97],[24,80],[8,52],[23,21]]
 ][i];
 const rgb=[
 ['#260313','#690721','#ae0c30','#f41d42','#ff455d','#ff958e','#ffe7c2'],
 ['#012521','#004b3d','#008158','#00b975','#28ed9c','#92ffdd','#e5fffc'],
 ['#070f47','#102776','#1449c4','#2468ff','#55adff','#9be6ff','#f0ffff']
 ][i],middle=hull.map(([x,y])=>[50+(x-50)*.72,47+(y-47)*.76]),inner=hull.map(([x,y])=>[50+(x-50)*.45,44+(y-44)*.48]);
 let poly=(pts,col,opacity=1)=>'<polygon stroke-width=".45" stroke="'+rgb[col]+'" fill="'+rgb[col]+'" opacity="'+opacity+'" points="'+pts.join(' ')+'"/>';
 let art=poly(hull,1);
 for(let a=0;a<8;a++){
  let b=(a+1)%8;
  art+=poly([hull[a],hull[b],middle[a]],[5,4,1,3,4,1,3,6][a])+poly([middle[a],middle[b],hull[b]],[4,2,3,5,2,3,4,5][a]);
  art+=poly([inner[a],inner[b],middle[b]],[3,1,2,3,4,2,1,4][a])+poly([middle[a],middle[b],inner[a]],[5,3,0,4,1,0,3,2][a]);
  art+=poly([inner[a],inner[b],[54,59]],[2,2,3,4,3,3,2,1][a]);
 }
 art+=poly([hull[7],middle[0],inner[6]],6,.48)+poly([middle[3],inner[3],hull[4]],5,.72)+poly([middle[5],inner[6],middle[7]],4,.32);
 return '<svg class="stone s'+i+'" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate('+[-10,9,9][i]+' 50 50) translate(5 5) scale(.9)">'+art+'<path d="M25 2l1.8 15L41 19l-14 1.4L25 34l-1.6-13.6L10 19l13.4-2Z" fill="#ffffec"/></g></svg>'
}
