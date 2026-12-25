const icons={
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
