var Wh=Object.defineProperty;var kh=(t)=>t;function Vh(t,e){this[t]=kh.bind(null,e)}var Xh=(t,e)=>{for(var n in e)Wh(t,n,{get:e[n],enumerable:!0,configurable:!0,set:Vh.bind(e,n)})};var $o={};Xh($o,{MAXL:()=>L0,PPM:()=>P0,blitFS:()=>Jo,blurFS:()=>Yo,fsq:()=>es,gradeFS:()=>Zo,grassFS:()=>Xo,grassVS:()=>Vo,lightFS:()=>qo,partFS:()=>N0,partVS:()=>D0,solidFS:()=>zo,solidVS:()=>Bo,terrainFS:()=>Go,terrainVS:()=>Ho,waterFS:()=>ko,waterVS:()=>Wo});var Dl="188";var Nl=0,sa=1,Ul=2;var ls=1,Fl=2,ki=3,Vi=0,We=1,qe=2,hi=0,cs=1,ra=2,aa=3,oa=4,Ol=5;var Xi=100,Bl=101,zl=102,Hl=103,Gl=104,Wl=200,kl=201,Vl=202,Xl=203,ql=204,Yl=205,Zl=206,Jl=207,$l=208,Kl=209,Ql=210,jl=211,tc=212,ec=213,nc=214,ic=0,sc=1,rc=2,la=3,ac=4,oc=5,lc=6,cc=7,hc=0,uc=1,dc=2,Sn=0,ca=1,ha=2,ua=3,da=4,fa=5,pa=6,ma=7;var ui=301,Jn=302,hs=303,us=304,fc=1000,ir=1001,pc=1002,Ue=1003,sr=1004;var ga=1005;var ye=1006,mc=1007;var qi=1008;var Ye=1009,gc=1010,xc=1011,ds=1012,xa=1013,dn=1014,bn=1015,Ze=1016,_a=1017,va=1018,di=1020,_c=35902,vc=35899,yc=1021,Mc=1022,fn=1023,fi=1026,zn=1027,rr=1028,ya=1029,pi=1030,Ma=1031;var Sa=1033,ar=33776,or=33777,lr=33778,cr=33779,ba=35840,Ea=35841,Ta=35842,wa=35843,Aa=36196,Ra=37492,Ca=37496,Ia=37488,Pa=37489,hr=37490,La=37491,Da=37808,Na=37809,Ua=37810,Fa=37811,Oa=37812,Ba=37813,za=37814,Ha=37815,Ga=37816,Wa=37817,ka=37818,Va=37819,Xa=37820,qa=37821,Ya=36492,Za=36494,Ja=36495,$a=36283,Ka=36284,ur=36285,Qa=36286;var ja=0,Sc=1,mi="",bc="srgb",fs="srgb-linear",to="linear",ne="srgb";var Ec=512,Tc=513,wc=514,eo=515,Ac=516,Rc=517,no=518,io=519;var dr=35048;var ps="300 es",so=2000;function qh(t){for(let e=t.length-1;e>=0;--e)if(t[e]>=65535)return!0;return!1}var Yh={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};if(typeof Float16Array<"u")Yh.Float16Array=Float16Array;function Zh(t){return ArrayBuffer.isView(t)&&!(t instanceof DataView)}function os(t){return document.createElementNS("http://www.w3.org/1999/xhtml",t)}function Cc(){let t=os("canvas");return t.style.display="block",t}var cl={},Gi=null;function ro(...t){let e="THREE."+t.shift();if(Gi)Gi("log",e,...t);else console.log(e,...t)}function Ic(t){let e=t[0];if(typeof e==="string"&&e.startsWith("TSL:")){let n=t[1];if(n&&n.isStackTrace)t[0]+=" "+n.getLocation();else t[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return t}function Lt(...t){t=Ic(t);let e="THREE."+t.shift();if(Gi)Gi("warn",e,...t);else{let n=t[0];if(n&&n.isStackTrace)console.warn(n.getError(e));else console.warn(e,...t)}}function Ct(...t){t=Ic(t);let e="THREE."+t.shift();if(Gi)Gi("error",e,...t);else{let n=t[0];if(n&&n.isStackTrace)console.error(n.getError(e));else console.error(e,...t)}}function yn(...t){let e=t.join(" ");if(e in cl)return;cl[e]=!0,Lt(...t)}function Pc(t,e,n){return new Promise(function(i,s){function r(){switch(t.clientWaitSync(e,t.SYNC_FLUSH_COMMANDS_BIT,0)){case t.WAIT_FAILED:s();break;case t.TIMEOUT_EXPIRED:setTimeout(r,n);break;default:i()}}setTimeout(r,n)})}var Lc={[0]:0,[2]:6,[4]:4,[3]:5,[1]:1,[6]:2,[7]:7,[5]:3};class Hn{addEventListener(t,e){if(this._listeners===void 0)this._listeners={};let n=this._listeners;if(n[t]===void 0)n[t]=[];if(n[t].indexOf(e)===-1)n[t].push(e)}hasEventListener(t,e){let n=this._listeners;if(n===void 0)return!1;return n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let i=n[t];if(i!==void 0){let s=i.indexOf(e);if(s!==-1)i.splice(s,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let i=n.slice(0);for(let s=0,r=i.length;s<r;s++)i[s].call(this,t);t.target=null}}}var Le=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Ur=Math.PI/180,nr=180/Math.PI;function ms(){let t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Le[t&255]+Le[t>>8&255]+Le[t>>16&255]+Le[t>>24&255]+"-"+Le[e&255]+Le[e>>8&255]+"-"+Le[e>>16&15|64]+Le[e>>24&255]+"-"+Le[n&63|128]+Le[n>>8&255]+"-"+Le[n>>16&255]+Le[n>>24&255]+Le[i&255]+Le[i>>8&255]+Le[i>>16&255]+Le[i>>24&255]).toLowerCase()}function Xt(t,e,n){return Math.max(e,Math.min(n,t))}function Jh(t,e){return(t%e+e)%e}function Fr(t,e,n){return(1-n)*t+n*e}function fr(t){return Math.pow(2,Math.floor(Math.log2(t)))}function ao(t){switch(t.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function $h(t,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return t;let n=ao(e);if(n===void 0)throw Error("THREE.MathUtils: Invalid component type.");return Math.max(t/n,-1)}function Kh(t,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return t;let n=ao(e);if(n===void 0)throw Error("THREE.MathUtils: Invalid component type.");return Math.round(t*n)}class Wt{static{this.prototype.isVector2=!0}constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,i=t.elements;return this.x=i[0]*e+i[3]*n+i[6],this.y=i[1]*e+i[4]*n+i[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Xt(this.x,t.x,e.x),this.y=Xt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=Xt(this.x,t,e),this.y=Xt(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Xt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Xt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),i=Math.sin(e),s=this.x-t.x,r=this.y-t.y;return this.x=s*n-r*i+t.x,this.y=s*i+r*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class je{constructor(t=0,e=0,n=0,i=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=i}static slerpFlat(t,e,n,i,s,r,a){let o=n[i+0],l=n[i+1],c=n[i+2],d=n[i+3],u=s[r+0],h=s[r+1],f=s[r+2],x=s[r+3];if(d!==x||o!==u||l!==h||c!==f){let y=o*u+l*h+c*f+d*x;if(y<0)u=-u,h=-h,f=-f,x=-x,y=-y;let m=1-a;if(y<0.9995){let g=Math.acos(y),S=Math.sin(g);m=Math.sin(m*g)/S,a=Math.sin(a*g)/S,o=o*m+u*a,l=l*m+h*a,c=c*m+f*a,d=d*m+x*a}else{o=o*m+u*a,l=l*m+h*a,c=c*m+f*a,d=d*m+x*a;let g=1/Math.sqrt(o*o+l*l+c*c+d*d);o*=g,l*=g,c*=g,d*=g}}t[e]=o,t[e+1]=l,t[e+2]=c,t[e+3]=d}static multiplyQuaternionsFlat(t,e,n,i,s,r){let a=n[i],o=n[i+1],l=n[i+2],c=n[i+3],d=s[r],u=s[r+1],h=s[r+2],f=s[r+3];return t[e]=a*f+c*d+o*h-l*u,t[e+1]=o*f+c*u+l*d-a*h,t[e+2]=l*f+c*h+a*u-o*d,t[e+3]=c*f-a*d-o*u-l*h,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,i){return this._x=t,this._y=e,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let{_x:n,_y:i,_z:s,_order:r}=t,{cos:a,sin:o}=Math,l=a(n/2),c=a(i/2),d=a(s/2),u=o(n/2),h=o(i/2),f=o(s/2);switch(r){case"XYZ":this._x=u*c*d+l*h*f,this._y=l*h*d-u*c*f,this._z=l*c*f+u*h*d,this._w=l*c*d-u*h*f;break;case"YXZ":this._x=u*c*d+l*h*f,this._y=l*h*d-u*c*f,this._z=l*c*f-u*h*d,this._w=l*c*d+u*h*f;break;case"ZXY":this._x=u*c*d-l*h*f,this._y=l*h*d+u*c*f,this._z=l*c*f+u*h*d,this._w=l*c*d-u*h*f;break;case"ZYX":this._x=u*c*d-l*h*f,this._y=l*h*d+u*c*f,this._z=l*c*f-u*h*d,this._w=l*c*d+u*h*f;break;case"YZX":this._x=u*c*d+l*h*f,this._y=l*h*d+u*c*f,this._z=l*c*f-u*h*d,this._w=l*c*d-u*h*f;break;case"XZY":this._x=u*c*d-l*h*f,this._y=l*h*d-u*c*f,this._z=l*c*f+u*h*d,this._w=l*c*d+u*h*f;break;default:Lt("Quaternion: .setFromEuler() encountered an unknown order: "+r)}if(e===!0)this._onChangeCallback();return this}setFromAxisAngle(t,e){let n=e/2,i=Math.sin(n);return this._x=t.x*i,this._y=t.y*i,this._z=t.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],i=e[4],s=e[8],r=e[1],a=e[5],o=e[9],l=e[2],c=e[6],d=e[10],u=n+a+d;if(u>0){let h=0.5/Math.sqrt(u+1);this._w=0.25/h,this._x=(c-o)*h,this._y=(s-l)*h,this._z=(r-i)*h}else if(n>a&&n>d){let h=2*Math.sqrt(1+n-a-d);this._w=(c-o)/h,this._x=0.25*h,this._y=(i+r)/h,this._z=(s+l)/h}else if(a>d){let h=2*Math.sqrt(1+a-n-d);this._w=(s-l)/h,this._x=(i+r)/h,this._y=0.25*h,this._z=(o+c)/h}else{let h=2*Math.sqrt(1+d-n-a);this._w=(r-i)/h,this._x=(s+l)/h,this._y=(o+c)/h,this._z=0.25*h}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;if(n<0.00000001)if(n=0,Math.abs(t.x)>Math.abs(t.z))this._x=-t.y,this._y=t.x,this._z=0,this._w=n;else this._x=0,this._y=-t.z,this._z=t.y,this._w=n;else this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n;return this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Xt(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let i=Math.min(1,e/n);return this.slerp(t,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();if(t===0)this._x=0,this._y=0,this._z=0,this._w=1;else t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t;return this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let{_x:n,_y:i,_z:s,_w:r}=t,{_x:a,_y:o,_z:l,_w:c}=e;return this._x=n*c+r*a+i*l-s*o,this._y=i*c+r*o+s*a-n*l,this._z=s*c+r*l+n*o-i*a,this._w=r*c-n*a-i*o-s*l,this._onChangeCallback(),this}slerp(t,e){let{_x:n,_y:i,_z:s,_w:r}=t,a=this.dot(t);if(a<0)n=-n,i=-i,s=-s,r=-r,a=-a;let o=1-e;if(a<0.9995){let l=Math.acos(a),c=Math.sin(l);o=Math.sin(o*l)/c,e=Math.sin(e*l)/c,this._x=this._x*o+n*e,this._y=this._y*o+i*e,this._z=this._z*o+s*e,this._w=this._w*o+r*e,this._onChangeCallback()}else this._x=this._x*o+n*e,this._y=this._y*o+i*e,this._z=this._z*o+s*e,this._w=this._w*o+r*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),s=Math.sqrt(n);return this.set(i*Math.sin(t),i*Math.cos(t),s*Math.sin(e),s*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class z{static{this.prototype.isVector3=!0}constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){if(n===void 0)n=this.z;return this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(hl.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(hl.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,i=this.z,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6]*i,this.y=s[1]*e+s[4]*n+s[7]*i,this.z=s[2]*e+s[5]*n+s[8]*i,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,i=this.z,s=t.elements,r=1/(s[3]*e+s[7]*n+s[11]*i+s[15]);return this.x=(s[0]*e+s[4]*n+s[8]*i+s[12])*r,this.y=(s[1]*e+s[5]*n+s[9]*i+s[13])*r,this.z=(s[2]*e+s[6]*n+s[10]*i+s[14])*r,this}applyQuaternion(t){let e=this.x,n=this.y,i=this.z,{x:s,y:r,z:a,w:o}=t,l=2*(r*i-a*n),c=2*(a*e-s*i),d=2*(s*n-r*e);return this.x=e+o*l+r*d-a*c,this.y=n+o*c+a*l-s*d,this.z=i+o*d+s*c-r*l,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,i=this.z,s=t.elements;return this.x=s[0]*e+s[4]*n+s[8]*i,this.y=s[1]*e+s[5]*n+s[9]*i,this.z=s[2]*e+s[6]*n+s[10]*i,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Xt(this.x,t.x,e.x),this.y=Xt(this.y,t.y,e.y),this.z=Xt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=Xt(this.x,t,e),this.y=Xt(this.y,t,e),this.z=Xt(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Xt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let{x:n,y:i,z:s}=t,{x:r,y:a,z:o}=e;return this.x=i*o-s*a,this.y=s*r-n*o,this.z=n*a-i*r,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return Or.copy(this).projectOnVector(t),this.sub(Or)}reflect(t){return this.sub(Or.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Xt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,i=this.z-t.z;return e*e+n*n+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let i=Math.sin(e)*t;return this.x=i*Math.sin(n),this.y=Math.cos(e)*t,this.z=i*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),i=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=i,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}var Or=new z,hl=new je;class Dt{static{this.prototype.isMatrix3=!0}constructor(t,e,n,i,s,r,a,o,l){if(this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0)this.set(t,e,n,i,s,r,a,o,l)}set(t,e,n,i,s,r,a,o,l){let c=this.elements;return c[0]=t,c[1]=i,c[2]=a,c[3]=e,c[4]=s,c[5]=o,c[6]=n,c[7]=r,c[8]=l,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,i=e.elements,s=this.elements,r=n[0],a=n[3],o=n[6],l=n[1],c=n[4],d=n[7],u=n[2],h=n[5],f=n[8],x=i[0],y=i[3],m=i[6],g=i[1],S=i[4],A=i[7],w=i[2],T=i[5],b=i[8];return s[0]=r*x+a*g+o*w,s[3]=r*y+a*S+o*T,s[6]=r*m+a*A+o*b,s[1]=l*x+c*g+d*w,s[4]=l*y+c*S+d*T,s[7]=l*m+c*A+d*b,s[2]=u*x+h*g+f*w,s[5]=u*y+h*S+f*T,s[8]=u*m+h*A+f*b,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],i=t[2],s=t[3],r=t[4],a=t[5],o=t[6],l=t[7],c=t[8];return e*r*c-e*a*l-n*s*c+n*a*o+i*s*l-i*r*o}invert(){let t=this.elements,e=t[0],n=t[1],i=t[2],s=t[3],r=t[4],a=t[5],o=t[6],l=t[7],c=t[8],d=c*r-a*l,u=a*o-c*s,h=l*s-r*o,f=e*d+n*u+i*h;if(f===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/f;return t[0]=d*x,t[1]=(i*l-c*n)*x,t[2]=(a*n-i*r)*x,t[3]=u*x,t[4]=(c*e-i*o)*x,t[5]=(i*s-a*e)*x,t[6]=h*x,t[7]=(n*o-l*e)*x,t[8]=(r*e-n*s)*x,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,i,s,r,a){let o=Math.cos(s),l=Math.sin(s);return this.set(n*o,n*l,-n*(o*r+l*a)+r+t,-i*l,i*o,-i*(-l*r+o*a)+a+e,0,0,1),this}scale(t,e){return yn("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Br.makeScale(t,e)),this}rotate(t){return yn("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Br.makeRotation(-t)),this}translate(t,e){return yn("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Br.makeTranslation(t,e)),this}makeTranslation(t,e){if(t.isVector2)this.set(1,0,t.x,0,1,t.y,0,0,1);else this.set(1,0,t,0,1,e,0,0,1);return this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let i=0;i<9;i++)if(e[i]!==n[i])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}}var Br=new Dt,ul=new Dt().set(0.4123908,0.3575843,0.1804808,0.212639,0.7151687,0.0721923,0.0193308,0.1191948,0.9505322),dl=new Dt().set(3.2409699,-1.5373832,-0.4986108,-0.9692436,1.8759675,0.0415551,0.0556301,-0.203977,1.0569715);function Qh(){let t={enabled:!0,workingColorSpace:"srgb-linear",spaces:{},convert:function(s,r,a){if(this.enabled===!1||r===a||!r||!a)return s;if(this.spaces[r].transfer==="srgb")s.r=Bn(s.r),s.g=Bn(s.g),s.b=Bn(s.b);if(this.spaces[r].primaries!==this.spaces[a].primaries)s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ);if(this.spaces[a].transfer==="srgb")s.r=Hi(s.r),s.g=Hi(s.g),s.b=Hi(s.b);return s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){if(s==="")return"linear";return this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[0.64,0.33,0.3,0.6,0.15,0.06],n=[0.2126,0.7152,0.0722],i=[0.3127,0.329];return t.define({["srgb-linear"]:{primaries:e,whitePoint:i,transfer:"linear",toXYZ:ul,fromXYZ:dl,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:"srgb"},outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}},["srgb"]:{primaries:e,whitePoint:i,transfer:"srgb",toXYZ:ul,fromXYZ:dl,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}}}),t}var Gt=Qh();function Bn(t){return t<0.04045?t*0.0773993808:Math.pow(t*0.9478672986+0.0521327014,2.4)}function Hi(t){return t<0.0031308?t*12.92:1.055*Math.pow(t,0.41666)-0.055}var Ai;class oo{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src))return t.src;if(typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{if(Ai===void 0)Ai=os("canvas");Ai.width=t.width,Ai.height=t.height;let i=Ai.getContext("2d");if(t instanceof ImageData)i.putImageData(t,0,0);else i.drawImage(t,0,0,t.width,t.height);n=Ai}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=os("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let i=n.getImageData(0,0,t.width,t.height),s=i.data;for(let r=0;r<s.length;r++)s[r]=Bn(s[r]/255)*255;return n.putImageData(i,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)if(e instanceof Uint8Array||e instanceof Uint8ClampedArray)e[n]=Math.floor(Bn(e[n]/255)*255);else e[n]=Bn(e[n]);return{data:e,width:t.width,height:t.height}}else return Lt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}}var jh=0;class gs{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:jh++}),this.uuid=ms(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;if(typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement)t.set(e.videoWidth,e.videoHeight,0);else if(typeof VideoFrame<"u"&&e instanceof VideoFrame)t.set(e.displayWidth,e.displayHeight,0);else if(e!==null)t.set(e.width||0,e.height||0,e.depth||0);else t.set(0,0,0);return t}set needsUpdate(t){if(t===!0)this.version++}toJSON(t){let e=t===void 0||typeof t==="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let s;if(Array.isArray(i)){s=[];for(let r=0,a=i.length;r<a;r++)if(i[r].isDataTexture)s.push(zr(i[r].image));else s.push(zr(i[r]))}else s=zr(i);n.url=s}if(!e)t.images[this.uuid]=n;return n}}function zr(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap)return oo.getDataURL(t);else if(t.data)return{data:Array.from(t.data),width:t.width,height:t.height,type:t.data.constructor.name};else return Lt("Texture: Unable to serialize Texture."),{}}var tu=0,Hr=new z;class Ne extends Hn{constructor(t=Ne.DEFAULT_IMAGE,e=Ne.DEFAULT_MAPPING,n=1001,i=1001,s=1006,r=1008,a=1023,o=1009,l=Ne.DEFAULT_ANISOTROPY,c=""){super();this.isTexture=!0,Object.defineProperty(this,"id",{value:tu++}),this.uuid=ms(),this.name="",this.source=new gs(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=s,this.minFilter=r,this.anisotropy=l,this.format=a,this.internalFormat=null,this.type=o,this.offset=new Wt(0,0),this.repeat=new Wt(1,1),this.center=new Wt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Dt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=c,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=t&&t.depth&&t.depth>1?!0:!1,this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Hr).x}get height(){return this.source.getSize(Hr).y}get depth(){return this.source.getSize(Hr).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){Lt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let i=this[e];if(i===void 0){Lt(`Texture.setValues(): property '${e}' does not exist.`);continue}if(i&&n&&(i.isVector2&&n.isVector2))i.copy(n);else if(i&&n&&(i.isVector3&&n.isVector3))i.copy(n);else if(i&&n&&(i.isMatrix3&&n.isMatrix3))i.copy(n);else this[e]=n}}toJSON(t){let e=t===void 0||typeof t==="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};if(Object.keys(this.userData).length>0)n.userData=this.userData;if(!e)t.textures[this.uuid]=n;return n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==300)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case 1000:t.x=t.x-Math.floor(t.x);break;case 1001:t.x=t.x<0?0:1;break;case 1002:if(Math.abs(Math.floor(t.x)%2)===1)t.x=Math.ceil(t.x)-t.x;else t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case 1000:t.y=t.y-Math.floor(t.y);break;case 1001:t.y=t.y<0?0:1;break;case 1002:if(Math.abs(Math.floor(t.y)%2)===1)t.y=Math.ceil(t.y)-t.y;else t.y=t.y-Math.floor(t.y);break}if(this.flipY)t.y=1-t.y;return t}set needsUpdate(t){if(t===!0)this.version++,this.source.needsUpdate=!0}set needsPMREMUpdate(t){if(t===!0)this.pmremVersion++}}Ne.DEFAULT_IMAGE=null;Ne.DEFAULT_MAPPING=300;Ne.DEFAULT_ANISOTROPY=1;class $t{static{this.prototype.isVector4=!0}constructor(t=0,e=0,n=0,i=1){this.x=t,this.y=e,this.z=n,this.w=i}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,i){return this.x=t,this.y=e,this.z=n,this.w=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,i=this.z,s=this.w,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*i+r[12]*s,this.y=r[1]*e+r[5]*n+r[9]*i+r[13]*s,this.z=r[2]*e+r[6]*n+r[10]*i+r[14]*s,this.w=r[3]*e+r[7]*n+r[11]*i+r[15]*s,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=Xt(t.w,-1,1);this.w=2*Math.acos(e);let n=Math.sqrt(1-e*e);if(n<0.0001)this.x=1,this.y=0,this.z=0;else this.x=t.x/n,this.y=t.y/n,this.z=t.z/n;return this}setAxisAngleFromRotationMatrix(t){let e,n,i,s,r=0.01,a=0.1,o=t.elements,l=o[0],c=o[4],d=o[8],u=o[1],h=o[5],f=o[9],x=o[2],y=o[6],m=o[10];if(Math.abs(c-u)<0.01&&Math.abs(d-x)<0.01&&Math.abs(f-y)<0.01){if(Math.abs(c+u)<0.1&&Math.abs(d+x)<0.1&&Math.abs(f+y)<0.1&&Math.abs(l+h+m-3)<0.1)return this.set(1,0,0,0),this;e=Math.PI;let S=(l+1)/2,A=(h+1)/2,w=(m+1)/2,T=(c+u)/4,b=(d+x)/4,p=(f+y)/4;if(S>A&&S>w)if(S<0.01)n=0,i=0.707106781,s=0.707106781;else n=Math.sqrt(S),i=T/n,s=b/n;else if(A>w)if(A<0.01)n=0.707106781,i=0,s=0.707106781;else i=Math.sqrt(A),n=T/i,s=p/i;else if(w<0.01)n=0.707106781,i=0.707106781,s=0;else s=Math.sqrt(w),n=b/s,i=p/s;return this.set(n,i,s,e),this}let g=Math.sqrt((y-f)*(y-f)+(d-x)*(d-x)+(u-c)*(u-c));if(Math.abs(g)<0.001)g=1;return this.x=(y-f)/g,this.y=(d-x)/g,this.z=(u-c)/g,this.w=Math.acos((l+h+m-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Xt(this.x,t.x,e.x),this.y=Xt(this.y,t.y,e.y),this.z=Xt(this.z,t.z,e.z),this.w=Xt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=Xt(this.x,t,e),this.y=Xt(this.y,t,e),this.z=Xt(this.z,t,e),this.w=Xt(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Xt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class lo extends Hn{constructor(t=1,e=1,n={}){super();n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:1006,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new $t(0,0,t,e),this.scissorTest=!1,this.viewport=new $t(0,0,t,e),this.textures=[];let i=n.count;for(let s=0;s<i;s++)this.textures[s]=new Ne({width:t,height:e,depth:n.depth}),this.textures[s].isRenderTargetTexture=!0,this.textures[s].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:1006,generateMipmaps:!1,flipY:!1,internalFormat:null};if(t.mapping!==void 0)e.mapping=t.mapping;if(t.wrapS!==void 0)e.wrapS=t.wrapS;if(t.wrapT!==void 0)e.wrapT=t.wrapT;if(t.wrapR!==void 0)e.wrapR=t.wrapR;if(t.magFilter!==void 0)e.magFilter=t.magFilter;if(t.minFilter!==void 0)e.minFilter=t.minFilter;if(t.format!==void 0)e.format=t.format;if(t.type!==void 0)e.type=t.type;if(t.anisotropy!==void 0)e.anisotropy=t.anisotropy;if(t.colorSpace!==void 0)e.colorSpace=t.colorSpace;if(t.flipY!==void 0)e.flipY=t.flipY;if(t.generateMipmaps!==void 0)e.generateMipmaps=t.generateMipmaps;if(t.mipmapsAutoUpdate!==void 0)e.mipmapsAutoUpdate=t.mipmapsAutoUpdate;if(t.internalFormat!==void 0)e.internalFormat=t.internalFormat;for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){if(this._depthTexture!==null&&this._depthTexture.renderTarget===this)this._depthTexture.renderTarget=null;if(t!==null&&t.renderTarget===null)t.renderTarget=this;this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let s=0,r=this.textures.length;s<r;s++){let a=this.textures[s],o=a.images?a.images[0]:a.image;if(o.width=t,o.height=e,o.depth=n,a.isData3DTexture!==!0)a.isArrayTexture=o.depth>1}let i=this._depthTexture;if(this.textures.length===0&&i!==null&&i.renderTarget===this)i.image.width=t,i.image.height=e,i.image.depth=n;this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let i=Object.assign({},t.textures[e].image);this.textures[e].source=new gs(i)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Me extends lo{constructor(t=1,e=1,n={}){super(t,e,n);this.isWebGLRenderTarget=!0}}class pr extends Ne{constructor(t=null,e=1,n=1,i=1){super(null);this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:i},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}}class co extends Ne{constructor(t=null,e=1,n=1,i=1){super(null);this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:i},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}}class Qt{static{this.prototype.isMatrix4=!0}constructor(t,e,n,i,s,r,a,o,l,c,d,u,h,f,x,y){if(this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0)this.set(t,e,n,i,s,r,a,o,l,c,d,u,h,f,x,y)}set(t,e,n,i,s,r,a,o,l,c,d,u,h,f,x,y){let m=this.elements;return m[0]=t,m[4]=e,m[8]=n,m[12]=i,m[1]=s,m[5]=r,m[9]=a,m[13]=o,m[2]=l,m[6]=c,m[10]=d,m[14]=u,m[3]=h,m[7]=f,m[11]=x,m[15]=y,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new Qt().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){if(this.determinantAffine()===0)return t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this;return t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,n=t.elements,i=1/Ri.setFromMatrixColumn(t,0).length(),s=1/Ri.setFromMatrixColumn(t,1).length(),r=1/Ri.setFromMatrixColumn(t,2).length();return e[0]=n[0]*i,e[1]=n[1]*i,e[2]=n[2]*i,e[3]=0,e[4]=n[4]*s,e[5]=n[5]*s,e[6]=n[6]*s,e[7]=0,e[8]=n[8]*r,e[9]=n[9]*r,e[10]=n[10]*r,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,{x:n,y:i,z:s}=t,r=Math.cos(n),a=Math.sin(n),o=Math.cos(i),l=Math.sin(i),c=Math.cos(s),d=Math.sin(s);if(t.order==="XYZ"){let u=r*c,h=r*d,f=a*c,x=a*d;e[0]=o*c,e[4]=-o*d,e[8]=l,e[1]=h+f*l,e[5]=u-x*l,e[9]=-a*o,e[2]=x-u*l,e[6]=f+h*l,e[10]=r*o}else if(t.order==="YXZ"){let u=o*c,h=o*d,f=l*c,x=l*d;e[0]=u+x*a,e[4]=f*a-h,e[8]=r*l,e[1]=r*d,e[5]=r*c,e[9]=-a,e[2]=h*a-f,e[6]=x+u*a,e[10]=r*o}else if(t.order==="ZXY"){let u=o*c,h=o*d,f=l*c,x=l*d;e[0]=u-x*a,e[4]=-r*d,e[8]=f+h*a,e[1]=h+f*a,e[5]=r*c,e[9]=x-u*a,e[2]=-r*l,e[6]=a,e[10]=r*o}else if(t.order==="ZYX"){let u=r*c,h=r*d,f=a*c,x=a*d;e[0]=o*c,e[4]=f*l-h,e[8]=u*l+x,e[1]=o*d,e[5]=x*l+u,e[9]=h*l-f,e[2]=-l,e[6]=a*o,e[10]=r*o}else if(t.order==="YZX"){let u=r*o,h=r*l,f=a*o,x=a*l;e[0]=o*c,e[4]=x-u*d,e[8]=f*d+h,e[1]=d,e[5]=r*c,e[9]=-a*c,e[2]=-l*c,e[6]=h*d+f,e[10]=u-x*d}else if(t.order==="XZY"){let u=r*o,h=r*l,f=a*o,x=a*l;e[0]=o*c,e[4]=-d,e[8]=l*c,e[1]=u*d+x,e[5]=r*c,e[9]=h*d-f,e[2]=f*d-h,e[6]=a*c,e[10]=x*d+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(eu,t,nu)}lookAt(t,e,n){let i=this.elements;if(Ve.subVectors(t,e),Ve.lengthSq()===0)Ve.z=1;if(Ve.normalize(),Xn.crossVectors(n,Ve),Xn.lengthSq()===0){if(Math.abs(n.z)===1)Ve.x+=0.0001;else Ve.z+=0.0001;Ve.normalize(),Xn.crossVectors(n,Ve)}return Xn.normalize(),Ps.crossVectors(Ve,Xn),i[0]=Xn.x,i[4]=Ps.x,i[8]=Ve.x,i[1]=Xn.y,i[5]=Ps.y,i[9]=Ve.y,i[2]=Xn.z,i[6]=Ps.z,i[10]=Ve.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,i=e.elements,s=this.elements,r=n[0],a=n[4],o=n[8],l=n[12],c=n[1],d=n[5],u=n[9],h=n[13],f=n[2],x=n[6],y=n[10],m=n[14],g=n[3],S=n[7],A=n[11],w=n[15],T=i[0],b=i[4],p=i[8],M=i[12],C=i[1],I=i[5],P=i[9],G=i[13],N=i[2],U=i[6],q=i[10],K=i[14],O=i[3],tt=i[7],k=i[11],J=i[15];return s[0]=r*T+a*C+o*N+l*O,s[4]=r*b+a*I+o*U+l*tt,s[8]=r*p+a*P+o*q+l*k,s[12]=r*M+a*G+o*K+l*J,s[1]=c*T+d*C+u*N+h*O,s[5]=c*b+d*I+u*U+h*tt,s[9]=c*p+d*P+u*q+h*k,s[13]=c*M+d*G+u*K+h*J,s[2]=f*T+x*C+y*N+m*O,s[6]=f*b+x*I+y*U+m*tt,s[10]=f*p+x*P+y*q+m*k,s[14]=f*M+x*G+y*K+m*J,s[3]=g*T+S*C+A*N+w*O,s[7]=g*b+S*I+A*U+w*tt,s[11]=g*p+S*P+A*q+w*k,s[15]=g*M+S*G+A*K+w*J,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],i=t[8],s=t[12],r=t[1],a=t[5],o=t[9],l=t[13],c=t[2],d=t[6],u=t[10],h=t[14],f=t[3],x=t[7],y=t[11],m=t[15],g=o*h-l*u,S=a*h-l*d,A=a*u-o*d,w=r*h-l*c,T=r*u-o*c,b=r*d-a*c;return e*(x*g-y*S+m*A)-n*(f*g-y*w+m*T)+i*(f*S-x*w+m*b)-s*(f*A-x*T+y*b)}determinantAffine(){let t=this.elements,e=t[0],n=t[4],i=t[8],s=t[1],r=t[5],a=t[9],o=t[2],l=t[6],c=t[10];return e*(r*c-a*l)-n*(s*c-a*o)+i*(s*l-r*o)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let i=this.elements;if(t.isVector3)i[12]=t.x,i[13]=t.y,i[14]=t.z;else i[12]=t,i[13]=e,i[14]=n;return this}invert(){let t=this.elements,e=t[0],n=t[1],i=t[2],s=t[3],r=t[4],a=t[5],o=t[6],l=t[7],c=t[8],d=t[9],u=t[10],h=t[11],f=t[12],x=t[13],y=t[14],m=t[15],g=e*a-n*r,S=e*o-i*r,A=e*l-s*r,w=n*o-i*a,T=n*l-s*a,b=i*l-s*o,p=c*x-d*f,M=c*y-u*f,C=c*m-h*f,I=d*y-u*x,P=d*m-h*x,G=u*m-h*y,N=g*G-S*P+A*I+w*C-T*M+b*p;if(N===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let U=1/N;return t[0]=(a*G-o*P+l*I)*U,t[1]=(i*P-n*G-s*I)*U,t[2]=(x*b-y*T+m*w)*U,t[3]=(u*T-d*b-h*w)*U,t[4]=(o*C-r*G-l*M)*U,t[5]=(e*G-i*C+s*M)*U,t[6]=(y*A-f*b-m*S)*U,t[7]=(c*b-u*A+h*S)*U,t[8]=(r*P-a*C+l*p)*U,t[9]=(n*C-e*P-s*p)*U,t[10]=(f*T-x*A+m*g)*U,t[11]=(d*A-c*T-h*g)*U,t[12]=(a*M-r*I-o*p)*U,t[13]=(e*I-n*M+i*p)*U,t[14]=(x*S-f*w-y*g)*U,t[15]=(c*w-d*S+u*g)*U,this}scale(t){let e=this.elements,{x:n,y:i,z:s}=t;return e[0]*=n,e[4]*=i,e[8]*=s,e[1]*=n,e[5]*=i,e[9]*=s,e[2]*=n,e[6]*=i,e[10]*=s,e[3]*=n,e[7]*=i,e[11]*=s,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],i=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,i))}makeTranslation(t,e,n){if(t.isVector3)this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1);else this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1);return this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),i=Math.sin(e),s=1-n,{x:r,y:a,z:o}=t,l=s*r,c=s*a;return this.set(l*r+n,l*a-i*o,l*o+i*a,0,l*a+i*o,c*a+n,c*o-i*r,0,l*o-i*a,c*o+i*r,s*o*o+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,i,s,r){return this.set(1,n,s,0,t,1,r,0,e,i,1,0,0,0,0,1),this}compose(t,e,n){let i=this.elements,{_x:s,_y:r,_z:a,_w:o}=e,l=s+s,c=r+r,d=a+a,u=s*l,h=s*c,f=s*d,x=r*c,y=r*d,m=a*d,g=o*l,S=o*c,A=o*d,{x:w,y:T,z:b}=n;return i[0]=(1-(x+m))*w,i[1]=(h+A)*w,i[2]=(f-S)*w,i[3]=0,i[4]=(h-A)*T,i[5]=(1-(u+m))*T,i[6]=(y+g)*T,i[7]=0,i[8]=(f+S)*b,i[9]=(y-g)*b,i[10]=(1-(u+x))*b,i[11]=0,i[12]=t.x,i[13]=t.y,i[14]=t.z,i[15]=1,this}decompose(t,e,n){let i=this.elements;t.x=i[12],t.y=i[13],t.z=i[14];let s=this.determinantAffine();if(s===0)return n.set(1,1,1),e.identity(),this;let r=Ri.set(i[0],i[1],i[2]).length(),a=Ri.set(i[4],i[5],i[6]).length(),o=Ri.set(i[8],i[9],i[10]).length();if(s<0)r=-r;on.copy(this);let l=1/r,c=1/a,d=1/o;return on.elements[0]*=l,on.elements[1]*=l,on.elements[2]*=l,on.elements[4]*=c,on.elements[5]*=c,on.elements[6]*=c,on.elements[8]*=d,on.elements[9]*=d,on.elements[10]*=d,e.setFromRotationMatrix(on),n.x=r,n.y=a,n.z=o,this}makePerspective(t,e,n,i,s,r,a=2000,o=!1){let l=this.elements,c=2*s/(e-t),d=2*s/(n-i),u=(e+t)/(e-t),h=(n+i)/(n-i),f,x;if(o)f=s/(r-s),x=r*s/(r-s);else if(a===2000)f=-(r+s)/(r-s),x=-2*r*s/(r-s);else if(a===2001)f=-r/(r-s),x=-r*s/(r-s);else throw Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return l[0]=c,l[4]=0,l[8]=u,l[12]=0,l[1]=0,l[5]=d,l[9]=h,l[13]=0,l[2]=0,l[6]=0,l[10]=f,l[14]=x,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(t,e,n,i,s,r,a=2000,o=!1){let l=this.elements,c=2/(e-t),d=2/(n-i),u=-(e+t)/(e-t),h=-(n+i)/(n-i),f,x;if(o)f=1/(r-s),x=r/(r-s);else if(a===2000)f=-2/(r-s),x=-(r+s)/(r-s);else if(a===2001)f=-1/(r-s),x=-s/(r-s);else throw Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return l[0]=c,l[4]=0,l[8]=0,l[12]=u,l[1]=0,l[5]=d,l[9]=0,l[13]=h,l[2]=0,l[6]=0,l[10]=f,l[14]=x,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let i=0;i<16;i++)if(e[i]!==n[i])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}}var Ri=new z,on=new Qt,eu=new z(0,0,0),nu=new z(1,1,1),Xn=new z,Ps=new z,Ve=new z,fl=new Qt,pl=new je;class Mn{constructor(t=0,e=0,n=0,i=Mn.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=i}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,i=this._order){return this._x=t,this._y=e,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let i=t.elements,s=i[0],r=i[4],a=i[8],o=i[1],l=i[5],c=i[9],d=i[2],u=i[6],h=i[10];switch(e){case"XYZ":if(this._y=Math.asin(Xt(a,-1,1)),Math.abs(a)<0.9999999)this._x=Math.atan2(-c,h),this._z=Math.atan2(-r,s);else this._x=Math.atan2(u,l),this._z=0;break;case"YXZ":if(this._x=Math.asin(-Xt(c,-1,1)),Math.abs(c)<0.9999999)this._y=Math.atan2(a,h),this._z=Math.atan2(o,l);else this._y=Math.atan2(-d,s),this._z=0;break;case"ZXY":if(this._x=Math.asin(Xt(u,-1,1)),Math.abs(u)<0.9999999)this._y=Math.atan2(-d,h),this._z=Math.atan2(-r,l);else this._y=0,this._z=Math.atan2(o,s);break;case"ZYX":if(this._y=Math.asin(-Xt(d,-1,1)),Math.abs(d)<0.9999999)this._x=Math.atan2(u,h),this._z=Math.atan2(o,s);else this._x=0,this._z=Math.atan2(-r,l);break;case"YZX":if(this._z=Math.asin(Xt(o,-1,1)),Math.abs(o)<0.9999999)this._x=Math.atan2(-c,l),this._y=Math.atan2(-d,s);else this._x=0,this._y=Math.atan2(a,h);break;case"XZY":if(this._z=Math.asin(-Xt(r,-1,1)),Math.abs(r)<0.9999999)this._x=Math.atan2(u,l),this._y=Math.atan2(a,s);else this._x=Math.atan2(-c,h),this._y=0;break;default:Lt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}if(this._order=e,n===!0)this._onChangeCallback();return this}setFromQuaternion(t,e,n){return fl.makeRotationFromQuaternion(t),this.setFromRotationMatrix(fl,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return pl.setFromEuler(this),this.setFromQuaternion(pl,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){if(this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0)this._order=t[3];return this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Mn.DEFAULT_ORDER="XYZ";class mr{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}}var iu=0,ml=new z,Ci=new je,Pn=new Qt,Ls=new z,is=new z,su=new z,ru=new je,gl=new z(1,0,0),xl=new z(0,1,0),_l=new z(0,0,1),vl={type:"added"},au={type:"removed"},Ii={type:"childadded",child:null},Gr={type:"childremoved",child:null},Wr=!0,kr=!0;class En extends Hn{constructor(){super();this.isObject3D=!0,Object.defineProperty(this,"id",{value:iu++}),this.uuid=ms(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=En.DEFAULT_UP.clone();let t=new z,e=new Mn,n=new je,i=new z(1,1,1);function s(){n.setFromEuler(e,!1)}function r(){e.setFromQuaternion(n,void 0,!1)}e._onChange(s),n._onChange(r),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Qt},normalMatrix:{value:new Dt}}),this.matrix=new Qt,this.matrixWorld=new Qt,this.matrixAutoUpdate=Wr,this.matrixWorldAutoUpdate=kr,this.matrixWorldNeedsUpdate=!1,this.layers=new mr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null)this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Ci.setFromAxisAngle(t,e),this.quaternion.multiply(Ci),this}rotateOnWorldAxis(t,e){return Ci.setFromAxisAngle(t,e),this.quaternion.premultiply(Ci),this}rotateX(t){return this.rotateOnAxis(gl,t)}rotateY(t){return this.rotateOnAxis(xl,t)}rotateZ(t){return this.rotateOnAxis(_l,t)}translateOnAxis(t,e){return ml.copy(t).applyQuaternion(this.quaternion),this.position.add(ml.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(gl,t)}translateY(t){return this.translateOnAxis(xl,t)}translateZ(t){return this.translateOnAxis(_l,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Pn.copy(this.matrixWorld).invert())}lookAt(t,e,n){if(t.isVector3)Ls.copy(t);else Ls.set(t,e,n);let i=this.parent;if(this.updateWorldMatrix(!0,!1),is.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight)Pn.lookAt(is,Ls,this.up);else Pn.lookAt(Ls,is,this.up);if(this.quaternion.setFromRotationMatrix(Pn),i)Pn.extractRotation(i.matrixWorld),Ci.setFromRotationMatrix(Pn),this.quaternion.premultiply(Ci.invert())}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}if(t===this)return Ct("Object3D.add: object can't be added as a child of itself.",t),this;if(t&&t.isObject3D)t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(vl),Ii.child=t,this.dispatchEvent(Ii),Ii.child=null;else Ct("Object3D.add: object not an instance of THREE.Object3D.",t);return this}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);if(e!==-1)t.parent=null,this.children.splice(e,1),t.dispatchEvent(au),Gr.child=t,this.dispatchEvent(Gr),Gr.child=null;return this}removeFromParent(){let t=this.parent;if(t!==null)t.remove(this);return this}clear(){return this.remove(...this.children)}attach(t){if(this.updateWorldMatrix(!0,!1),Pn.copy(this.matrixWorld).invert(),t.parent!==null)t.parent.updateWorldMatrix(!0,!1),Pn.multiply(t.parent.matrixWorld);return t.applyMatrix4(Pn),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(vl),Ii.child=t,this.dispatchEvent(Ii),Ii.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,i=this.children.length;n<i;n++){let r=this.children[n].getObjectByProperty(t,e);if(r!==void 0)return r}return}getObjectsByProperty(t,e,n=[]){if(this[t]===e)n.push(this);let i=this.children;for(let s=0,r=i.length;s<r;s++)i[s].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(is,t,su),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(is,ru,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;if(e!==null)t(e),e.traverseAncestors(t)}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let{x:e,y:n,z:i}=t,s=this.matrix.elements;s[12]+=e-s[0]*e-s[4]*n-s[8]*i,s[13]+=n-s[1]*e-s[5]*n-s[9]*i,s[14]+=i-s[2]*e-s[6]*n-s[10]*i}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||t){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,t=!0}let e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){let i=this.parent;if(t===!0&&i!==null){if(i.updateWorldMatrix(!0,!1)===!0)n=!0}if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||n){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,n=!0}if(e===!0){let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].updateWorldMatrix(!1,!0,n)}return n}toJSON(t){let e=t===void 0||typeof t==="string",n={};if(e)t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"};let i={};if(i.uuid=this.uuid,i.type=this.type,i.name=this.name,i.castShadow=this.castShadow,i.receiveShadow=this.receiveShadow,i.visible=this.visible,i.frustumCulled=this.frustumCulled,i.renderOrder=this.renderOrder,i.static=this.static,i.matrixAutoUpdate=this.matrixAutoUpdate,i.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0)i.userData=this.userData;if(i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.pivot!==null)i.pivot=this.pivot.toArray();if(this.morphTargetDictionary!==void 0)i.morphTargetDictionary=Object.assign({},this.morphTargetDictionary);if(this.morphTargetInfluences!==void 0)i.morphTargetInfluences=this.morphTargetInfluences.slice();if(this.isMesh)i.count=this.count;if(this.isInstancedMesh){if(i.type="InstancedMesh",i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null)i.instanceColor=this.instanceColor.toJSON();if(this.morphTexture!==null)i.morphTexture=this.morphTexture.toJSON(t)}if(this.isBatchedMesh){if(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.geometryInfo=this._geometryInfo.map((a)=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),i.instanceInfo=this._instanceInfo.map((a)=>({...a})),i.availableInstanceIds=this._availableInstanceIds.slice(),i.availableGeometryIds=this._availableGeometryIds.slice(),i.nextIndexStart=this._nextIndexStart,i.nextVertexStart=this._nextVertexStart,i.geometryCount=this._geometryCount,i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.matricesTexture=this._matricesTexture.toJSON(t),i.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null)i.colorsTexture=this._colorsTexture.toJSON(t);if(this.boundingSphere!==null)i.boundingSphere=this.boundingSphere.toJSON();if(this.boundingBox!==null)i.boundingBox=this.boundingBox.toJSON()}function s(a,o){if(a[o.uuid]===void 0)a[o.uuid]=o.toJSON(t);return o.uuid}if(this.isScene){if(this.background){if(this.background.isColor)i.background=this.background.toJSON();else if(this.background.isTexture)i.background=this.background.toJSON(t).uuid}if(this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0)i.environment=this.environment.toJSON(t).uuid}else if(this.isMesh||this.isLine||this.isPoints){i.geometry=s(t.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let o=a.shapes;if(Array.isArray(o))for(let l=0,c=o.length;l<c;l++){let d=o[l];s(t.shapes,d)}else s(t.shapes,o)}}if(this.isSkinnedMesh){if(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0)s(t.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid}if(this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let o=0,l=this.material.length;o<l;o++)a.push(s(t.materials,this.material[o]));i.material=a}else i.material=s(t.materials,this.material);if(this.children.length>0){i.children=[];for(let a=0;a<this.children.length;a++)i.children.push(this.children[a].toJSON(t).object)}if(this.animations.length>0){i.animations=[];for(let a=0;a<this.animations.length;a++){let o=this.animations[a];i.animations.push(s(t.animations,o))}}if(e){let a=r(t.geometries),o=r(t.materials),l=r(t.textures),c=r(t.images),d=r(t.shapes),u=r(t.skeletons),h=r(t.animations),f=r(t.nodes);if(a.length>0)n.geometries=a;if(o.length>0)n.materials=o;if(l.length>0)n.textures=l;if(c.length>0)n.images=c;if(d.length>0)n.shapes=d;if(u.length>0)n.skeletons=u;if(h.length>0)n.animations=h;if(f.length>0)n.nodes=f}return n.object=i,n;function r(a){let o=[];for(let l in a){let c=a[l];delete c.metadata,o.push(c)}return o}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let i=t.children[n];this.add(i.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return yn('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Wr}static set DEFAULT_MATRIX_AUTO_UPDATE(t){yn('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Wr=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return yn('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),kr}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){yn('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),kr=t}}En.DEFAULT_UP=new z(0,1,0);class On extends En{constructor(){super();this.isGroup=!0,this.type="Group"}}var ou={type:"move"};class xs{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){if(this._hand===null)this._hand=new On,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1};return this._hand}getTargetRaySpace(){if(this._targetRay===null)this._targetRay=new On,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new z,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new z;return this._targetRay}getGripSpace(){if(this._grip===null)this._grip=new On,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new z,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new z,this._grip.eventsEnabled=!1;return this._grip}dispatchEvent(t){if(this._targetRay!==null)this._targetRay.dispatchEvent(t);if(this._grip!==null)this._grip.dispatchEvent(t);if(this._hand!==null)this._hand.dispatchEvent(t);return this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){if(this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null)this._targetRay.visible=!1;if(this._grip!==null)this._grip.visible=!1;if(this._hand!==null)this._hand.visible=!1;return this}update(t,e,n){let i=null,s=null,r=null,a=this._targetRay,o=this._grip,l=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(l&&t.hand){r=!0;for(let x of t.hand.values()){let y=e.getJointPose(x,n),m=this._getHandJoint(l,x);if(y!==null)m.matrix.fromArray(y.transform.matrix),m.matrix.decompose(m.position,m.quaternion,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=y.radius;m.visible=y!==null}let c=l.joints["index-finger-tip"],d=l.joints["thumb-tip"],u=c.position.distanceTo(d.position),h=0.02,f=0.005;if(l.inputState.pinching&&u>h+f)l.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this});else if(!l.inputState.pinching&&u<=h-f)l.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this})}else if(o!==null&&t.gripSpace){if(s=e.getPose(t.gripSpace,n),s!==null){if(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity)o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity);else o.hasLinearVelocity=!1;if(s.angularVelocity)o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity);else o.hasAngularVelocity=!1;if(o.eventsEnabled)o.dispatchEvent({type:"gripUpdated",data:t,target:this})}}if(a!==null){if(i=e.getPose(t.targetRaySpace,n),i===null&&s!==null)i=s;if(i!==null){if(a.matrix.fromArray(i.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,i.linearVelocity)a.hasLinearVelocity=!0,a.linearVelocity.copy(i.linearVelocity);else a.hasLinearVelocity=!1;if(i.angularVelocity)a.hasAngularVelocity=!0,a.angularVelocity.copy(i.angularVelocity);else a.hasAngularVelocity=!1;this.dispatchEvent(ou)}}}if(a!==null)a.visible=i!==null;if(o!==null)o.visible=s!==null;if(l!==null)l.visible=r!==null;return this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new On;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}}var Dc={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},ln={h:0,s:0,l:0},ri={h:0,s:0,l:0};function Vr(t,e,n){if(n<0)n+=1;if(n>1)n-=1;if(n<0.16666666666666666)return t+(e-t)*6*n;if(n<0.5)return e;if(n<0.6666666666666666)return t+(e-t)*6*(0.6666666666666666-n);return t}class kt{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let i=t;if(i&&i.isColor)this.copy(i);else if(typeof i==="number")this.setHex(i);else if(typeof i==="string")this.setStyle(i)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e="srgb"){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,Gt.colorSpaceToWorking(this,e),this}setRGB(t,e,n,i=Gt.workingColorSpace){return this.r=t,this.g=e,this.b=n,Gt.colorSpaceToWorking(this,i),this}setHSL(t,e,n,i=Gt.workingColorSpace){if(t=Jh(t,1),e=Xt(e,0,1),n=Xt(n,0,1),e===0)this.r=this.g=this.b=n;else{let s=n<=0.5?n*(1+e):n+e-n*e,r=2*n-s;this.r=Vr(r,s,t+0.3333333333333333),this.g=Vr(r,s,t),this.b=Vr(r,s,t-0.3333333333333333)}return Gt.colorSpaceToWorking(this,i),this}setStyle(t,e="srgb"){function n(s){if(s===void 0)return;if(parseFloat(s)<1)Lt("Color: Alpha component of "+t+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(t)){let s,r=i[1],a=i[2];switch(r){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,e);if(s=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(100,parseFloat(s[1]))/100,Math.min(100,parseFloat(s[2]))/100,Math.min(100,parseFloat(s[3]))/100,e);break;case"hsl":case"hsla":if(s=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,e);break;default:Lt("Color: Unknown color model "+t)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(t)){let s=i[1],r=s.length;if(r===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,e);else if(r===6)return this.setHex(parseInt(s,16),e);else Lt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e="srgb"){let n=Dc[t.toLowerCase()];if(n!==void 0)this.setHex(n,e);else Lt("Color: Unknown color "+t);return this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Bn(t.r),this.g=Bn(t.g),this.b=Bn(t.b),this}copyLinearToSRGB(t){return this.r=Hi(t.r),this.g=Hi(t.g),this.b=Hi(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t="srgb"){return Gt.workingToColorSpace(De.copy(this),t),Math.round(Xt(De.r*255,0,255))*65536+Math.round(Xt(De.g*255,0,255))*256+Math.round(Xt(De.b*255,0,255))}getHexString(t="srgb"){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=Gt.workingColorSpace){Gt.workingToColorSpace(De.copy(this),e);let{r:n,g:i,b:s}=De,r=Math.max(n,i,s),a=Math.min(n,i,s),o,l,c=(a+r)/2;if(a===r)o=0,l=0;else{let d=r-a;switch(l=c<=0.5?d/(r+a):d/(2-r-a),r){case n:o=(i-s)/d+(i<s?6:0);break;case i:o=(s-n)/d+2;break;case s:o=(n-i)/d+4;break}o/=6}return t.h=o,t.s=l,t.l=c,t}getRGB(t,e=Gt.workingColorSpace){return Gt.workingToColorSpace(De.copy(this),e),t.r=De.r,t.g=De.g,t.b=De.b,t}getStyle(t="srgb"){Gt.workingToColorSpace(De.copy(this),t);let{r:e,g:n,b:i}=De;if(t!=="srgb")return`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`;return`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(t,e,n){return this.getHSL(ln),this.setHSL(ln.h+t,ln.s+e,ln.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){if(this.getHSL(ln),t.getHSL(ri),ln.s===0)ln.h=ri.h;if(ri.s===0)ri.h=ln.h;let n=Fr(ln.h,ri.h,e),i=Fr(ln.s,ri.s,e),s=Fr(ln.l,ri.l,e);return this.setHSL(n,i,s),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,i=this.b,s=t.elements;return this.r=s[0]*e+s[3]*n+s[6]*i,this.g=s[1]*e+s[4]*n+s[7]*i,this.b=s[2]*e+s[5]*n+s[8]*i,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}var De=new kt;kt.NAMES=Dc;class gi extends En{constructor(){super();if(this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Mn,this.environmentIntensity=1,this.environmentRotation=new Mn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);if(this.fog!==null)e.object.fog=this.fog.toJSON();return e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}}var cn=new z,Ln=new z,Xr=new z,Dn=new z,Pi=new z,Li=new z,yl=new z,qr=new z,Yr=new z,Zr=new z,Jr=new $t,$r=new $t,Kr=new $t;class Fn{constructor(t=new z,e=new z,n=new z){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,i){i.subVectors(n,e),cn.subVectors(t,e),i.cross(cn);let s=i.lengthSq();if(s>0)return i.multiplyScalar(1/Math.sqrt(s));return i.set(0,0,0)}static getBarycoord(t,e,n,i,s){cn.subVectors(i,e),Ln.subVectors(n,e),Xr.subVectors(t,e);let r=cn.dot(cn),a=cn.dot(Ln),o=cn.dot(Xr),l=Ln.dot(Ln),c=Ln.dot(Xr),d=r*l-a*a;if(d===0)return s.set(0,0,0),null;let u=1/d,h=(l*o-a*c)*u,f=(r*c-a*o)*u;return s.set(1-h-f,f,h)}static containsPoint(t,e,n,i){if(this.getBarycoord(t,e,n,i,Dn)===null)return!1;return Dn.x>=0&&Dn.y>=0&&Dn.x+Dn.y<=1}static getInterpolation(t,e,n,i,s,r,a,o){if(this.getBarycoord(t,e,n,i,Dn)===null){if(o.x=0,o.y=0,"z"in o)o.z=0;if("w"in o)o.w=0;return null}return o.setScalar(0),o.addScaledVector(s,Dn.x),o.addScaledVector(r,Dn.y),o.addScaledVector(a,Dn.z),o}static getInterpolatedAttribute(t,e,n,i,s,r){return Jr.setScalar(0),$r.setScalar(0),Kr.setScalar(0),Jr.fromBufferAttribute(t,e),$r.fromBufferAttribute(t,n),Kr.fromBufferAttribute(t,i),r.setScalar(0),r.addScaledVector(Jr,s.x),r.addScaledVector($r,s.y),r.addScaledVector(Kr,s.z),r}static isFrontFacing(t,e,n,i){return cn.subVectors(n,e),Ln.subVectors(t,e),cn.cross(Ln).dot(i)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,i){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[i]),this}setFromAttributeAndIndices(t,e,n,i){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,i),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return cn.subVectors(this.c,this.b),Ln.subVectors(this.a,this.b),cn.cross(Ln).length()*0.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(0.3333333333333333)}getNormal(t){return Fn.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return Fn.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,i,s){return Fn.getInterpolation(t,this.a,this.b,this.c,e,n,i,s)}containsPoint(t){return Fn.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return Fn.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,i=this.b,s=this.c,r,a;Pi.subVectors(i,n),Li.subVectors(s,n),qr.subVectors(t,n);let o=Pi.dot(qr),l=Li.dot(qr);if(o<=0&&l<=0)return e.copy(n);Yr.subVectors(t,i);let c=Pi.dot(Yr),d=Li.dot(Yr);if(c>=0&&d<=c)return e.copy(i);let u=o*d-c*l;if(u<=0&&o>=0&&c<=0&&o-c>0)return r=o/(o-c),e.copy(n).addScaledVector(Pi,r);Zr.subVectors(t,s);let h=Pi.dot(Zr),f=Li.dot(Zr);if(f>=0&&h<=f)return e.copy(s);let x=h*l-o*f;if(x<=0&&l>=0&&f<=0)return a=l/(l-f),e.copy(n).addScaledVector(Li,a);let y=c*f-h*d;if(y<=0&&d-c>=0&&h-f>=0)return yl.subVectors(s,i),a=(d-c)/(d-c+(h-f)),e.copy(i).addScaledVector(yl,a);let m=1/(y+x+u);return r=x*m,a=u*m,e.copy(n).addScaledVector(Pi,r).addScaledVector(Li,a)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}}class xi{constructor(t=new z(1/0,1/0,1/0),e=new z(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(hn.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(hn.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=hn.copy(e).multiplyScalar(0.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(0.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let s=n.getAttribute("position");if(e===!0&&s!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let r=0,a=s.count;r<a;r++){if(t.isMesh===!0)t.getVertexPosition(r,hn);else hn.fromBufferAttribute(s,r);hn.applyMatrix4(t.matrixWorld),this.expandByPoint(hn)}else{if(t.boundingBox!==void 0){if(t.boundingBox===null)t.computeBoundingBox();Ds.copy(t.boundingBox)}else{if(n.boundingBox===null)n.computeBoundingBox();Ds.copy(n.boundingBox)}Ds.applyMatrix4(t.matrixWorld),this.union(Ds)}}let i=t.children;for(let s=0,r=i.length;s<r;s++)this.expandByObject(i[s],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){if(t.isEmpty())return!1;return this.clampPoint(t.center,hn),hn.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,n;if(t.normal.x>0)e=t.normal.x*this.min.x,n=t.normal.x*this.max.x;else e=t.normal.x*this.max.x,n=t.normal.x*this.min.x;if(t.normal.y>0)e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y;else e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y;if(t.normal.z>0)e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z;else e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z;return e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;if(this.getCenter(ss),Ns.subVectors(this.max,ss),Di.subVectors(t.a,ss),Ni.subVectors(t.b,ss),Ui.subVectors(t.c,ss),!Qr(lu,Di,Ni,Ui,Ns))return!1;qn.subVectors(Ni,Di),Yn.subVectors(Ui,Ni),ai.subVectors(Di,Ui);let e=[0,-qn.z,qn.y,0,-Yn.z,Yn.y,0,-ai.z,ai.y,qn.z,0,-qn.x,Yn.z,0,-Yn.x,ai.z,0,-ai.x,-qn.y,qn.x,0,-Yn.y,Yn.x,0,-ai.y,ai.x,0];if(!Qr(e,Di,Ni,Ui,Ns))return!1;return Us.crossVectors(qn,Yn),e=[Us.x,Us.y,Us.z],Qr(e,Di,Ni,Ui,Ns)}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,hn).distanceTo(t)}getBoundingSphere(t){if(this.isEmpty())t.makeEmpty();else this.getCenter(t.center),t.radius=this.getSize(hn).length()*0.5;return t}intersect(t){if(this.min.max(t.min),this.max.min(t.max),this.isEmpty())this.makeEmpty();return this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){if(this.isEmpty())return this;return Nn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Nn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Nn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Nn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Nn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Nn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Nn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Nn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Nn),this}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}}var Nn=[new z,new z,new z,new z,new z,new z,new z,new z],hn=new z,Ds=new xi,Di=new z,Ni=new z,Ui=new z,qn=new z,Yn=new z,ai=new z,ss=new z,Ns=new z,Us=new z,oi=new z,lu=[1,0,0,0,1,0,0,0,1];function Qr(t,e,n,i,s){for(let r=0,a=t.length-3;r<=a;r+=3){oi.fromArray(t,r);let o=s.x*Math.abs(oi.x)+s.y*Math.abs(oi.y)+s.z*Math.abs(oi.z),l=e.dot(oi),c=n.dot(oi),d=i.dot(oi);if(Math.max(-Math.max(l,c,d),Math.min(l,c,d))>o)return!1}return!0}var _e=new z,Fs=new Wt,cu=0;class un extends Hn{constructor(t,e,n=!1){super();if(Array.isArray(t))throw TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:cu++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=35044,this.updateRanges=[],this.gpuType=1015,this.version=0,this._normalizationScale=t!==void 0?ao(t):void 0}onUploadCallback(){}set needsUpdate(t){if(t===!0)this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let i=0,s=this.itemSize;i<s;i++)this.array[t+i]=e.array[n+i];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)Fs.fromBufferAttribute(this,e),Fs.applyMatrix3(t),this.setXY(e,Fs.x,Fs.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)_e.fromBufferAttribute(this,e),_e.applyMatrix3(t),this.setXYZ(e,_e.x,_e.y,_e.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)_e.fromBufferAttribute(this,e),_e.applyMatrix4(t),this.setXYZ(e,_e.x,_e.y,_e.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)_e.fromBufferAttribute(this,e),_e.applyNormalMatrix(t),this.setXYZ(e,_e.x,_e.y,_e.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)_e.fromBufferAttribute(this,e),_e.transformDirection(t),this.setXYZ(e,_e.x,_e.y,_e.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];if(this.normalized)n=this._denormalize(n);return n}setComponent(t,e,n){if(this.normalized)n=this._normalize(n);return this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];if(this.normalized)e=this._denormalize(e);return e}setX(t,e){if(this.normalized)e=this._normalize(e);return this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];if(this.normalized)e=this._denormalize(e);return e}setY(t,e){if(this.normalized)e=this._normalize(e);return this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];if(this.normalized)e=this._denormalize(e);return e}setZ(t,e){if(this.normalized)e=this._normalize(e);return this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];if(this.normalized)e=this._denormalize(e);return e}setW(t,e){if(this.normalized)e=this._normalize(e);return this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){if(t*=this.itemSize,this.normalized)e=this._normalize(e),n=this._normalize(n);return this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,i){if(t*=this.itemSize,this.normalized)e=this._normalize(e),n=this._normalize(n),i=this._normalize(i);return this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=i,this}setXYZW(t,e,n,i,s){if(t*=this.itemSize,this.normalized)e=this._normalize(e),n=this._normalize(n),i=this._normalize(i),s=this._normalize(s);return this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=i,this.array[t+3]=s,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):$h(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Kh(t,this.array)}}class Yi extends un{constructor(t,e,n){super(new Uint8Array(t),e,n)}}class gr extends un{constructor(t,e,n){super(new Uint16Array(t),e,n)}}class xr extends un{constructor(t,e,n){super(new Uint32Array(t),e,n)}}class me extends un{constructor(t,e,n){super(new Float32Array(t),e,n)}}var hu=new xi,rs=new z,jr=new z;class _s{constructor(t=new z,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;if(e!==void 0)n.copy(e);else hu.setFromPoints(t).getCenter(n);let i=0;for(let s=0,r=t.length;s<r;s++)i=Math.max(i,n.distanceToSquared(t[s]));return this.radius=Math.sqrt(i),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);if(e.copy(t),n>this.radius*this.radius)e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center);return e}getBoundingBox(t){if(this.isEmpty())return t.makeEmpty(),t;return t.set(this.center,this.center),t.expandByScalar(this.radius),t}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;rs.subVectors(t,this.center);let e=rs.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),i=(n-this.radius)*0.5;this.center.addScaledVector(rs,i/n),this.radius+=i}return this}union(t){if(t.isEmpty())return this;if(this.isEmpty())return this.copy(t),this;if(this.center.equals(t.center)===!0)this.radius=Math.max(this.radius,t.radius);else jr.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(rs.copy(t.center).add(jr)),this.expandByPoint(rs.copy(t.center).sub(jr));return this}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}}var uu=0,Ke=new Qt,ta=new En,Fi=new z,Xe=new xi,as=new xi,xn=new z,Os=new z,Bs=new z;class Fe extends Hn{constructor(){super();this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:uu++}),this.uuid=ms(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){if(Array.isArray(t))this.index=new((qh(t))?xr:gr)(t,1);else this.index=t;return this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;if(e!==void 0)e.applyMatrix4(t),e.needsUpdate=!0;let n=this.attributes.normal;if(n!==void 0){let s=new Dt().getNormalMatrix(t);n.applyNormalMatrix(s),n.needsUpdate=!0}let i=this.attributes.tangent;if(i!==void 0)i.transformDirection(t),i.needsUpdate=!0;if(this.boundingBox!==null)this.computeBoundingBox();if(this.boundingSphere!==null)this.computeBoundingSphere();return this._transformed=!0,this}applyQuaternion(t){return Ke.makeRotationFromQuaternion(t),this.applyMatrix4(Ke),this}rotateX(t){return Ke.makeRotationX(t),this.applyMatrix4(Ke),this}rotateY(t){return Ke.makeRotationY(t),this.applyMatrix4(Ke),this}rotateZ(t){return Ke.makeRotationZ(t),this.applyMatrix4(Ke),this}translate(t,e,n){return Ke.makeTranslation(t,e,n),this.applyMatrix4(Ke),this}scale(t,e,n){return Ke.makeScale(t,e,n),this.applyMatrix4(Ke),this}lookAt(t){return ta.lookAt(t),ta.updateMatrix(),this.applyMatrix4(ta.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Fi).negate(),this.translate(Fi.x,Fi.y,Fi.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let i=0,s=t.length;i<s;i++){let r=t[i];n.push(r.x,r.y,r.z||0)}this.setAttribute("position",new me(n,3))}else{let n=Math.min(t.length,e.count);for(let i=0;i<n;i++){let s=t[i];e.setXYZ(i,s.x,s.y,s.z||0)}if(t.length>e.count)Lt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.");e.needsUpdate=!0}return this}computeBoundingBox(){if(this.boundingBox===null)this.boundingBox=new xi;let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ct("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new z(-1/0,-1/0,-1/0),new z(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,i=e.length;n<i;n++){let s=e[n];if(Xe.setFromBufferAttribute(s),this.morphTargetsRelative)Os.addVectors(this.boundingBox.min,Xe.min),Bs.addVectors(this.boundingBox.max,Xe.max),this.boundingBox.expandByPoint(Os),this.boundingBox.expandByPoint(Bs);else this.boundingBox.expandByPoint(Xe.min),this.boundingBox.expandByPoint(Xe.max)}}else this.boundingBox.makeEmpty();if(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))Ct('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){if(this.boundingSphere===null)this.boundingSphere=new _s;let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ct("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new z,1/0);return}if(t){let n=this.boundingSphere.center;if(Xe.setFromBufferAttribute(t),e)for(let s=0,r=e.length;s<r;s++){let a=e[s];if(as.setFromBufferAttribute(a),this.morphTargetsRelative)Os.addVectors(Xe.min,as.min),Bs.addVectors(Xe.max,as.max),Xe.expandByPoint(Os),Xe.expandByPoint(Bs);else Xe.expandByPoint(as.min),Xe.expandByPoint(as.max)}Xe.getCenter(n);let i=0;for(let s=0,r=t.count;s<r;s++)xn.fromBufferAttribute(t,s),i=Math.max(i,n.distanceToSquared(xn));if(e)for(let s=0,r=e.length;s<r;s++){let a=e[s],o=this.morphTargetsRelative;for(let l=0,c=a.count;l<c;l++){if(xn.fromBufferAttribute(a,l),o)Fi.fromBufferAttribute(t,l),xn.add(Fi);i=Math.max(i,n.distanceToSquared(xn))}}if(this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius))Ct('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Ct("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let{position:n,normal:i,uv:s}=e,r=this.getAttribute("tangent");if(r===void 0||r.count!==n.count)r=new un(new Float32Array(4*n.count),4),this.setAttribute("tangent",r);let a=[],o=[],l=new Uint8Array(n.count);for(let M=0;M<n.count;M++)a[M]=new z,o[M]=new z;let c=new z,d=new z,u=new z,h=new Wt,f=new Wt,x=new Wt,y=new z,m=new z;function g(M,C,I){l[M]=l[C]=l[I]=1,c.fromBufferAttribute(n,M),d.fromBufferAttribute(n,C),u.fromBufferAttribute(n,I),h.fromBufferAttribute(s,M),f.fromBufferAttribute(s,C),x.fromBufferAttribute(s,I),d.sub(c),u.sub(c),f.sub(h),x.sub(h);let P=1/(f.x*x.y-x.x*f.y);if(!isFinite(P))return;y.copy(d).multiplyScalar(x.y).addScaledVector(u,-f.y).multiplyScalar(P),m.copy(u).multiplyScalar(f.x).addScaledVector(d,-x.x).multiplyScalar(P),a[M].add(y),a[C].add(y),a[I].add(y),o[M].add(m),o[C].add(m),o[I].add(m)}let S=this.groups;if(S.length===0)S=[{start:0,count:t.count}];for(let M=0,C=S.length;M<C;++M){let I=S[M],{start:P,count:G}=I;for(let N=P,U=Math.min(t.count,P+G);N<U;N+=3)g(t.getX(N+0),t.getX(N+1),t.getX(N+2))}let A=new z,w=new z,T=new z,b=new z;function p(M){T.fromBufferAttribute(i,M),b.copy(T);let C=a[M];if(A.copy(C),A.sub(T.multiplyScalar(T.dot(C))).normalize(),A.lengthSq()===0){if(Math.abs(b.x)<0.9)A.set(1,0,0);else A.set(0,1,0);A.crossVectors(b,A).normalize()}w.crossVectors(b,C);let P=w.dot(o[M])<0?-1:1;r.setXYZW(M,A.x,A.y,A.z,P)}for(let M=0,C=n.count;M<C;++M)if(l[M])p(M);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new un(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let u=0,h=n.count;u<h;u++)n.setXYZ(u,0,0,0);let i=new z,s=new z,r=new z,a=new z,o=new z,l=new z,c=new z,d=new z;if(t)for(let u=0,h=t.count;u<h;u+=3){let f=t.getX(u+0),x=t.getX(u+1),y=t.getX(u+2);i.fromBufferAttribute(e,f),s.fromBufferAttribute(e,x),r.fromBufferAttribute(e,y),c.subVectors(r,s),d.subVectors(i,s),c.cross(d),a.fromBufferAttribute(n,f),o.fromBufferAttribute(n,x),l.fromBufferAttribute(n,y),a.add(c),o.add(c),l.add(c),n.setXYZ(f,a.x,a.y,a.z),n.setXYZ(x,o.x,o.y,o.z),n.setXYZ(y,l.x,l.y,l.z)}else for(let u=0,h=e.count;u<h;u+=3)i.fromBufferAttribute(e,u+0),s.fromBufferAttribute(e,u+1),r.fromBufferAttribute(e,u+2),c.subVectors(r,s),d.subVectors(i,s),c.cross(d),n.setXYZ(u+0,c.x,c.y,c.z),n.setXYZ(u+1,c.x,c.y,c.z),n.setXYZ(u+2,c.x,c.y,c.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)xn.fromBufferAttribute(t,e),xn.normalize(),t.setXYZ(e,xn.x,xn.y,xn.z)}toNonIndexed(){function t(a,o){let{array:l,itemSize:c,normalized:d}=a,u=new l.constructor(o.length*c),h=0,f=0;for(let x=0,y=o.length;x<y;x++){if(a.isInterleavedBufferAttribute)h=o[x]*a.data.stride+a.offset;else h=o[x]*c;for(let m=0;m<c;m++)u[f++]=l[h++]}return new un(u,c,d)}if(this.index===null)return Lt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new Fe,n=this.index.array,i=this.attributes;for(let a in i){let o=i[a],l=t(o,n);e.setAttribute(a,l)}let s=this.morphAttributes;for(let a in s){let o=[],l=s[a];for(let c=0,d=l.length;c<d;c++){let u=l[c],h=t(u,n);o.push(h)}e.morphAttributes[a]=o}e.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;for(let a=0,o=r.length;a<o;a++){let l=r[a];e.addGroup(l.start,l.count,l.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0)t.userData=this.userData;if(this.parameters!==void 0&&this._transformed!==!0){let o=this.parameters;for(let l in o)if(o[l]!==void 0)t[l]=o[l];return t}t.data={attributes:{}};let e=this.index;if(e!==null)t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)};let n=this.attributes;for(let o in n){let l=n[o];t.data.attributes[o]=l.toJSON(t.data)}let i={},s=!1;for(let o in this.morphAttributes){let l=this.morphAttributes[o],c=[];for(let d=0,u=l.length;d<u;d++){let h=l[d];c.push(h.toJSON(t.data))}if(c.length>0)i[o]=c,s=!0}if(s)t.data.morphAttributes=i,t.data.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;if(r.length>0)t.data.groups=JSON.parse(JSON.stringify(r));let a=this.boundingSphere;if(a!==null)t.data.boundingSphere=a.toJSON();return t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;if(n!==null)this.setIndex(n.clone());let i=t.attributes;for(let l in i){let c=i[l];this.setAttribute(l,c.clone(e))}let s=t.morphAttributes;for(let l in s){let c=[],d=s[l];for(let u=0,h=d.length;u<h;u++)c.push(d[u].clone(e));this.morphAttributes[l]=c}this.morphTargetsRelative=t.morphTargetsRelative;let r=t.groups;for(let l=0,c=r.length;l<c;l++){let d=r[l];this.addGroup(d.start,d.count,d.materialIndex)}let a=t.boundingBox;if(a!==null)this.boundingBox=a.clone();let o=t.boundingSphere;if(o!==null)this.boundingSphere=o.clone();return this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}var ea=new z,du=new z,fu=new Dt;class vn{constructor(t=new z(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,i){return this.normal.set(t,e,n),this.constant=i,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let i=ea.subVectors(n,e).cross(du.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(i,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){let i=t.delta(ea),s=this.normal.dot(i);if(s===0){if(this.distanceToPoint(t.start)===0)return e.copy(t.start);return null}let r=-(t.start.dot(this.normal)+this.constant)/s;if(n===!0&&(r<0||r>1))return null;return e.copy(t.start).addScaledVector(i,r)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||fu.getNormalMatrix(t),i=this.coplanarPoint(ea).applyMatrix4(t),s=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(s),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}}var pu=0;class Zi extends Hn{constructor(){super();this.isMaterial=!0,Object.defineProperty(this,"id",{value:pu++}),this.uuid=ms(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new kt(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=7680,this.stencilZFail=7680,this.stencilZPass=7680,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){if(this._alphaTest>0!==t>0)this.version++;this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t===void 0)return;for(let e in t){let n=t[e];if(n===void 0){Lt(`Material: parameter '${e}' has value of undefined.`);continue}let i=this[e];if(i===void 0){Lt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}if(i&&i.isColor)i.set(n);else if(i&&i.isVector2&&(n&&n.isVector2)||i&&i.isEuler&&(n&&n.isEuler)||i&&i.isVector3&&(n&&n.isVector3))i.copy(n);else this[e]=n}}toJSON(t){let e=t===void 0||typeof t==="string";if(e)t={textures:{},images:{}};let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};if(n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor)n.color=this.color.getHex();if(this.roughness!==void 0)n.roughness=this.roughness;if(this.metalness!==void 0)n.metalness=this.metalness;if(this.sheen!==void 0)n.sheen=this.sheen;if(this.sheenColor&&this.sheenColor.isColor)n.sheenColor=this.sheenColor.getHex();if(this.sheenRoughness!==void 0)n.sheenRoughness=this.sheenRoughness;if(this.emissive&&this.emissive.isColor)n.emissive=this.emissive.getHex();if(this.emissiveIntensity!==void 0)n.emissiveIntensity=this.emissiveIntensity;if(this.specular&&this.specular.isColor)n.specular=this.specular.getHex();if(this.specularIntensity!==void 0)n.specularIntensity=this.specularIntensity;if(this.specularColor&&this.specularColor.isColor)n.specularColor=this.specularColor.getHex();if(this.shininess!==void 0)n.shininess=this.shininess;if(this.clearcoat!==void 0)n.clearcoat=this.clearcoat;if(this.clearcoatRoughness!==void 0)n.clearcoatRoughness=this.clearcoatRoughness;if(this.diffuseRoughness!==void 0)n.diffuseRoughness=this.diffuseRoughness;if(this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture)n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid;if(this.clearcoatMap&&this.clearcoatMap.isTexture)n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid;if(this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture)n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid;if(this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture)n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray();if(this.sheenColorMap&&this.sheenColorMap.isTexture)n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid;if(this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture)n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid;if(this.dispersion!==void 0)n.dispersion=this.dispersion;if(this.retroreflectivity!==void 0)n.retroreflectivity=this.retroreflectivity;if(this.iridescence!==void 0)n.iridescence=this.iridescence;if(this.iridescenceIOR!==void 0)n.iridescenceIOR=this.iridescenceIOR;if(this.iridescenceThicknessMinimum!==void 0)n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum;if(this.iridescenceThicknessMaximum!==void 0)n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum;if(this.iridescenceMap&&this.iridescenceMap.isTexture)n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid;if(this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture)n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid;if(this.anisotropy!==void 0)n.anisotropy=this.anisotropy;if(this.anisotropyRotation!==void 0)n.anisotropyRotation=this.anisotropyRotation;if(this.anisotropyMap&&this.anisotropyMap.isTexture)n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid;if(this.map&&this.map.isTexture)n.map=this.map.toJSON(t).uuid;if(this.matcap&&this.matcap.isTexture)n.matcap=this.matcap.toJSON(t).uuid;if(this.alphaMap&&this.alphaMap.isTexture)n.alphaMap=this.alphaMap.toJSON(t).uuid;if(this.lightMap&&this.lightMap.isTexture)n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity;if(this.aoMap&&this.aoMap.isTexture)n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity;if(this.bumpMap&&this.bumpMap.isTexture)n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale;if(this.normalMap&&this.normalMap.isTexture)n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray();if(this.displacementMap&&this.displacementMap.isTexture)n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias;if(this.roughnessMap&&this.roughnessMap.isTexture)n.roughnessMap=this.roughnessMap.toJSON(t).uuid;if(this.metalnessMap&&this.metalnessMap.isTexture)n.metalnessMap=this.metalnessMap.toJSON(t).uuid;if(this.emissiveMap&&this.emissiveMap.isTexture)n.emissiveMap=this.emissiveMap.toJSON(t).uuid;if(this.specularMap&&this.specularMap.isTexture)n.specularMap=this.specularMap.toJSON(t).uuid;if(this.specularIntensityMap&&this.specularIntensityMap.isTexture)n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid;if(this.specularColorMap&&this.specularColorMap.isTexture)n.specularColorMap=this.specularColorMap.toJSON(t).uuid;if(this.envMap&&this.envMap.isTexture){if(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0)n.combine=this.combine}if(this.envMapRotation!==void 0)n.envMapRotation=this.envMapRotation.toArray();if(this.envMapIntensity!==void 0)n.envMapIntensity=this.envMapIntensity;if(this.reflectivity!==void 0)n.reflectivity=this.reflectivity;if(this.refractionRatio!==void 0)n.refractionRatio=this.refractionRatio;if(this.gradientMap&&this.gradientMap.isTexture)n.gradientMap=this.gradientMap.toJSON(t).uuid;if(this.transmission!==void 0)n.transmission=this.transmission;if(this.transmissionMap&&this.transmissionMap.isTexture)n.transmissionMap=this.transmissionMap.toJSON(t).uuid;if(this.thickness!==void 0)n.thickness=this.thickness;if(this.thicknessMap&&this.thicknessMap.isTexture)n.thicknessMap=this.thicknessMap.toJSON(t).uuid;if(this.attenuationDistance!==void 0)n.attenuationDistance=this.attenuationDistance;if(this.attenuationColor!==void 0)n.attenuationColor=this.attenuationColor.getHex();if(this.size!==void 0)n.size=this.size;if(this.sizeAttenuation!==void 0)n.sizeAttenuation=this.sizeAttenuation;if(Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0)n.clippingPlanes=this.clippingPlanes.map((s)=>s.toJSON());if(this.rotation!==void 0)n.rotation=this.rotation;if(this.depthPacking!==void 0)n.depthPacking=this.depthPacking;if(this.linewidth!==void 0)n.linewidth=this.linewidth;if(this.linecap!==void 0)n.linecap=this.linecap;if(this.linejoin!==void 0)n.linejoin=this.linejoin;if(this.dashSize!==void 0)n.dashSize=this.dashSize;if(this.gapSize!==void 0)n.gapSize=this.gapSize;if(this.scale!==void 0)n.scale=this.scale;if(this.wireframe!==void 0)n.wireframe=this.wireframe;if(this.wireframeLinewidth!==void 0)n.wireframeLinewidth=this.wireframeLinewidth;if(this.wireframeLinecap!==void 0)n.wireframeLinecap=this.wireframeLinecap;if(this.wireframeLinejoin!==void 0)n.wireframeLinejoin=this.wireframeLinejoin;if(this.flatShading!==void 0)n.flatShading=this.flatShading;if(this.fog!==void 0)n.fog=this.fog;if(Object.keys(this.userData).length>0)n.userData=this.userData;function i(s){let r=[];for(let a in s){let o=s[a];delete o.metadata,r.push(o)}return r}if(e){let s=i(t.textures),r=i(t.images);if(s.length>0)n.textures=s;if(r.length>0)n.images=r}return n}fromJSON(t,e){if(t.uuid!==void 0)this.uuid=t.uuid;if(t.name!==void 0)this.name=t.name;if(t.color!==void 0&&this.color!==void 0)this.color.setHex(t.color);if(t.roughness!==void 0)this.roughness=t.roughness;if(t.metalness!==void 0)this.metalness=t.metalness;if(t.sheen!==void 0)this.sheen=t.sheen;if(t.sheenColor!==void 0)this.sheenColor=new kt().setHex(t.sheenColor);if(t.sheenRoughness!==void 0)this.sheenRoughness=t.sheenRoughness;if(t.emissive!==void 0&&this.emissive!==void 0)this.emissive.setHex(t.emissive);if(t.specular!==void 0&&this.specular!==void 0)this.specular.setHex(t.specular);if(t.specularIntensity!==void 0)this.specularIntensity=t.specularIntensity;if(t.specularColor!==void 0&&this.specularColor!==void 0)this.specularColor.setHex(t.specularColor);if(t.shininess!==void 0)this.shininess=t.shininess;if(t.clearcoat!==void 0)this.clearcoat=t.clearcoat;if(t.clearcoatRoughness!==void 0)this.clearcoatRoughness=t.clearcoatRoughness;if(t.diffuseRoughness!==void 0)this.diffuseRoughness=t.diffuseRoughness;if(t.dispersion!==void 0)this.dispersion=t.dispersion;if(t.retroreflectivity!==void 0)this.retroreflectivity=t.retroreflectivity;if(t.iridescence!==void 0)this.iridescence=t.iridescence;if(t.iridescenceIOR!==void 0)this.iridescenceIOR=t.iridescenceIOR;if(t.iridescenceThicknessMinimum!==void 0)this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum;if(t.iridescenceThicknessMaximum!==void 0)this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum;if(t.iridescenceThicknessRange!==void 0)this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1];if(t.transmission!==void 0)this.transmission=t.transmission;if(t.thickness!==void 0)this.thickness=t.thickness;if(t.attenuationDistance!==void 0)this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance;if(t.attenuationColor!==void 0&&this.attenuationColor!==void 0)this.attenuationColor.setHex(t.attenuationColor);if(t.anisotropy!==void 0)this.anisotropy=t.anisotropy;if(t.anisotropyRotation!==void 0)this.anisotropyRotation=t.anisotropyRotation;if(t.fog!==void 0)this.fog=t.fog;if(t.flatShading!==void 0)this.flatShading=t.flatShading;if(t.blending!==void 0)this.blending=t.blending;if(t.combine!==void 0)this.combine=t.combine;if(t.side!==void 0)this.side=t.side;if(t.shadowSide!==void 0)this.shadowSide=t.shadowSide;if(t.opacity!==void 0)this.opacity=t.opacity;if(t.transparent!==void 0)this.transparent=t.transparent;if(t.alphaTest!==void 0)this.alphaTest=t.alphaTest;if(t.alphaHash!==void 0)this.alphaHash=t.alphaHash;if(t.depthFunc!==void 0)this.depthFunc=t.depthFunc;if(t.depthTest!==void 0)this.depthTest=t.depthTest;if(t.depthWrite!==void 0)this.depthWrite=t.depthWrite;if(t.colorWrite!==void 0)this.colorWrite=t.colorWrite;if(t.clippingPlanes!==void 0)this.clippingPlanes=t.clippingPlanes.map((n)=>new vn().fromJSON(n));if(t.clipIntersection!==void 0)this.clipIntersection=t.clipIntersection;if(t.clipShadows!==void 0)this.clipShadows=t.clipShadows;if(t.depthPacking!==void 0)this.depthPacking=t.depthPacking;if(t.blendSrc!==void 0)this.blendSrc=t.blendSrc;if(t.blendDst!==void 0)this.blendDst=t.blendDst;if(t.blendEquation!==void 0)this.blendEquation=t.blendEquation;if(t.blendSrcAlpha!==void 0)this.blendSrcAlpha=t.blendSrcAlpha;if(t.blendDstAlpha!==void 0)this.blendDstAlpha=t.blendDstAlpha;if(t.blendEquationAlpha!==void 0)this.blendEquationAlpha=t.blendEquationAlpha;if(t.blendColor!==void 0&&this.blendColor!==void 0)this.blendColor.setHex(t.blendColor);if(t.blendAlpha!==void 0)this.blendAlpha=t.blendAlpha;if(t.stencilWriteMask!==void 0)this.stencilWriteMask=t.stencilWriteMask;if(t.stencilFunc!==void 0)this.stencilFunc=t.stencilFunc;if(t.stencilRef!==void 0)this.stencilRef=t.stencilRef;if(t.stencilFuncMask!==void 0)this.stencilFuncMask=t.stencilFuncMask;if(t.stencilFail!==void 0)this.stencilFail=t.stencilFail;if(t.stencilZFail!==void 0)this.stencilZFail=t.stencilZFail;if(t.stencilZPass!==void 0)this.stencilZPass=t.stencilZPass;if(t.stencilWrite!==void 0)this.stencilWrite=t.stencilWrite;if(t.wireframe!==void 0)this.wireframe=t.wireframe;if(t.wireframeLinewidth!==void 0)this.wireframeLinewidth=t.wireframeLinewidth;if(t.wireframeLinecap!==void 0)this.wireframeLinecap=t.wireframeLinecap;if(t.wireframeLinejoin!==void 0)this.wireframeLinejoin=t.wireframeLinejoin;if(t.rotation!==void 0)this.rotation=t.rotation;if(t.linewidth!==void 0)this.linewidth=t.linewidth;if(t.linecap!==void 0)this.linecap=t.linecap;if(t.linejoin!==void 0)this.linejoin=t.linejoin;if(t.dashSize!==void 0)this.dashSize=t.dashSize;if(t.gapSize!==void 0)this.gapSize=t.gapSize;if(t.scale!==void 0)this.scale=t.scale;if(t.polygonOffset!==void 0)this.polygonOffset=t.polygonOffset;if(t.polygonOffsetFactor!==void 0)this.polygonOffsetFactor=t.polygonOffsetFactor;if(t.polygonOffsetUnits!==void 0)this.polygonOffsetUnits=t.polygonOffsetUnits;if(t.dithering!==void 0)this.dithering=t.dithering;if(t.alphaToCoverage!==void 0)this.alphaToCoverage=t.alphaToCoverage;if(t.premultipliedAlpha!==void 0)this.premultipliedAlpha=t.premultipliedAlpha;if(t.forceSinglePass!==void 0)this.forceSinglePass=t.forceSinglePass;if(t.allowOverride!==void 0)this.allowOverride=t.allowOverride;if(t.visible!==void 0)this.visible=t.visible;if(t.toneMapped!==void 0)this.toneMapped=t.toneMapped;if(t.userData!==void 0)this.userData=t.userData;if(t.vertexColors!==void 0)if(typeof t.vertexColors==="number")this.vertexColors=t.vertexColors>0;else this.vertexColors=t.vertexColors;if(t.size!==void 0)this.size=t.size;if(t.sizeAttenuation!==void 0)this.sizeAttenuation=t.sizeAttenuation;if(t.map!==void 0)this.map=e[t.map]||null;if(t.matcap!==void 0)this.matcap=e[t.matcap]||null;if(t.alphaMap!==void 0)this.alphaMap=e[t.alphaMap]||null;if(t.bumpMap!==void 0)this.bumpMap=e[t.bumpMap]||null;if(t.bumpScale!==void 0)this.bumpScale=t.bumpScale;if(t.normalMap!==void 0)this.normalMap=e[t.normalMap]||null;if(t.normalMapType!==void 0)this.normalMapType=t.normalMapType;if(t.normalScale!==void 0){let n=t.normalScale;if(Array.isArray(n)===!1)n=[n,n];this.normalScale=new Wt().fromArray(n)}if(t.displacementMap!==void 0)this.displacementMap=e[t.displacementMap]||null;if(t.displacementScale!==void 0)this.displacementScale=t.displacementScale;if(t.displacementBias!==void 0)this.displacementBias=t.displacementBias;if(t.roughnessMap!==void 0)this.roughnessMap=e[t.roughnessMap]||null;if(t.metalnessMap!==void 0)this.metalnessMap=e[t.metalnessMap]||null;if(t.emissiveMap!==void 0)this.emissiveMap=e[t.emissiveMap]||null;if(t.emissiveIntensity!==void 0)this.emissiveIntensity=t.emissiveIntensity;if(t.specularMap!==void 0)this.specularMap=e[t.specularMap]||null;if(t.specularIntensityMap!==void 0)this.specularIntensityMap=e[t.specularIntensityMap]||null;if(t.specularColorMap!==void 0)this.specularColorMap=e[t.specularColorMap]||null;if(t.envMap!==void 0)this.envMap=e[t.envMap]||null;if(t.envMapRotation!==void 0)this.envMapRotation.fromArray(t.envMapRotation);if(t.envMapIntensity!==void 0)this.envMapIntensity=t.envMapIntensity;if(t.reflectivity!==void 0)this.reflectivity=t.reflectivity;if(t.refractionRatio!==void 0)this.refractionRatio=t.refractionRatio;if(t.lightMap!==void 0)this.lightMap=e[t.lightMap]||null;if(t.lightMapIntensity!==void 0)this.lightMapIntensity=t.lightMapIntensity;if(t.aoMap!==void 0)this.aoMap=e[t.aoMap]||null;if(t.aoMapIntensity!==void 0)this.aoMapIntensity=t.aoMapIntensity;if(t.gradientMap!==void 0)this.gradientMap=e[t.gradientMap]||null;if(t.clearcoatMap!==void 0)this.clearcoatMap=e[t.clearcoatMap]||null;if(t.clearcoatRoughnessMap!==void 0)this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null;if(t.clearcoatNormalMap!==void 0)this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null;if(t.clearcoatNormalScale!==void 0)this.clearcoatNormalScale=new Wt().fromArray(t.clearcoatNormalScale);if(t.diffuseRoughnessMap!==void 0)this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null;if(t.iridescenceMap!==void 0)this.iridescenceMap=e[t.iridescenceMap]||null;if(t.iridescenceThicknessMap!==void 0)this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null;if(t.transmissionMap!==void 0)this.transmissionMap=e[t.transmissionMap]||null;if(t.thicknessMap!==void 0)this.thicknessMap=e[t.thicknessMap]||null;if(t.anisotropyMap!==void 0)this.anisotropyMap=e[t.anisotropyMap]||null;if(t.sheenColorMap!==void 0)this.sheenColorMap=e[t.sheenColorMap]||null;if(t.sheenRoughnessMap!==void 0)this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null;return this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let i=e.length;n=Array(i);for(let s=0;s!==i;++s)n[s]=e[s].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){if(t===!0)this.version++}}var Un=new z,na=new z,zs=new z,Hs=new z;class ho{constructor(t=new z,e=new z(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Un)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);if(n<0)return e.copy(this.origin);return e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Un.subVectors(t,this.origin).dot(this.direction);if(e<0)return this.origin.distanceToSquared(t);return Un.copy(this.origin).addScaledVector(this.direction,e),Un.distanceToSquared(t)}distanceSqToSegment(t,e,n,i){na.copy(t).add(e).multiplyScalar(0.5),zs.copy(e).sub(t).normalize(),Hs.copy(this.origin).sub(na);let s=t.distanceTo(e)*0.5,r=-this.direction.dot(zs),a=Hs.dot(this.direction),o=-Hs.dot(zs),l=Hs.lengthSq(),c=Math.abs(1-r*r),d,u,h,f;if(c>0)if(d=r*o-a,u=r*a-o,f=s*c,d>=0)if(u>=-f)if(u<=f){let x=1/c;d*=x,u*=x,h=d*(d+r*u+2*a)+u*(r*d+u+2*o)+l}else u=s,d=Math.max(0,-(r*u+a)),h=-d*d+u*(u+2*o)+l;else u=-s,d=Math.max(0,-(r*u+a)),h=-d*d+u*(u+2*o)+l;else if(u<=-f)d=Math.max(0,-(-r*s+a)),u=d>0?-s:Math.min(Math.max(-s,-o),s),h=-d*d+u*(u+2*o)+l;else if(u<=f)d=0,u=Math.min(Math.max(-s,-o),s),h=u*(u+2*o)+l;else d=Math.max(0,-(r*s+a)),u=d>0?s:Math.min(Math.max(-s,-o),s),h=-d*d+u*(u+2*o)+l;else u=r>0?-s:s,d=Math.max(0,-(r*u+a)),h=-d*d+u*(u+2*o)+l;if(n)n.copy(this.origin).addScaledVector(this.direction,d);if(i)i.copy(na).addScaledVector(zs,u);return h}intersectSphere(t,e){if(t.radius<0)return null;Un.subVectors(t.center,this.origin);let n=Un.dot(this.direction),i=Un.dot(Un)-n*n,s=t.radius*t.radius;if(i>s)return null;let r=Math.sqrt(s-i),a=n-r,o=n+r;if(o<0)return null;if(a<0)return this.at(o,e);return this.at(a,e)}intersectsSphere(t){if(t.radius<0)return!1;return this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0){if(t.distanceToPoint(this.origin)===0)return 0;return null}let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);if(n===null)return null;return this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);if(e===0)return!0;if(t.normal.dot(this.direction)*e<0)return!0;return!1}intersectBox(t,e){let n,i,s,r,a,o,l=1/this.direction.x,c=1/this.direction.y,d=1/this.direction.z,u=this.origin;if(l>=0)n=(t.min.x-u.x)*l,i=(t.max.x-u.x)*l;else n=(t.max.x-u.x)*l,i=(t.min.x-u.x)*l;if(c>=0)s=(t.min.y-u.y)*c,r=(t.max.y-u.y)*c;else s=(t.max.y-u.y)*c,r=(t.min.y-u.y)*c;if(n>r||s>i)return null;if(s>n||isNaN(n))n=s;if(r<i||isNaN(i))i=r;if(d>=0)a=(t.min.z-u.z)*d,o=(t.max.z-u.z)*d;else a=(t.max.z-u.z)*d,o=(t.min.z-u.z)*d;if(n>o||a>i)return null;if(a>n||n!==n)n=a;if(o<i||i!==i)i=o;if(i<0)return null;return this.at(n>=0?n:i,e)}intersectsBox(t){return this.intersectBox(t,Un)!==null}intersectTriangle(t,e,n,i,s){let r=this.origin,a=this.direction,{x:o,y:l,z:c}=a,d=t.x-r.x,u=t.y-r.y,h=t.z-r.z,f=e.x-r.x,x=e.y-r.y,y=e.z-r.z,m=n.x-r.x,g=n.y-r.y,S=n.z-r.z,A=Math.abs(o),w=Math.abs(l),T=Math.abs(c),b,p,M,C,I,P,G,N,U,q,K,O;if(A>=w&&A>=T)if(M=o,P=d,U=f,O=m,o>=0)b=l,p=c,C=u,I=h,G=x,N=y,q=g,K=S;else b=c,p=l,C=h,I=u,G=y,N=x,q=S,K=g;else if(w>=T)if(M=l,P=u,U=x,O=g,l>=0)b=c,p=o,C=h,I=d,G=y,N=f,q=S,K=m;else b=o,p=c,C=d,I=h,G=f,N=y,q=m,K=S;else if(M=c,P=h,U=y,O=S,c>=0)b=o,p=l,C=d,I=u,G=f,N=x,q=m,K=g;else b=l,p=o,C=u,I=d,G=x,N=f,q=g,K=m;if(M===0)return null;let tt=b/M,k=p/M,J=1/M,_t=C-tt*P,gt=I-k*P,Q=G-tt*U,nt=N-k*U,vt=q-tt*O,Tt=K-k*O,wt=vt*nt-Tt*Q,yt=_t*Tt-gt*vt,Yt=Q*gt-nt*_t;if(i){if(wt<0||yt<0||Yt<0)return null}else if((wt<0||yt<0||Yt<0)&&(wt>0||yt>0||Yt>0))return null;let zt=wt+yt+Yt;if(zt===0)return null;let Ut=J*(wt*P+yt*U+Yt*O);if(zt>0?Ut<0:Ut>0)return null;return this.at(Ut/zt,s)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class uo extends Zi{constructor(t){super();this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new kt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Mn,this.combine=0,this.reflectivity=1,this.refractionRatio=0.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}}var Ml=new Qt,li=new ho,Gs=new _s,Sl=new z,Ws=new z,ks=new z,Vs=new z,bl=new z,El=new z,Tl=new z,Xs=new Wt,qs=new Wt,Ys=new Wt,ia=new $t,Zs=new $t,wl=new z,Js=new z;class Oe extends En{constructor(t=new Fe,e=new uo){super();this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){if(super.copy(t,e),t.morphTargetInfluences!==void 0)this.morphTargetInfluences=t.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(t.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let i=e[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=i.length;s<r;s++){let a=i[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,n){let i=this.geometry,s=i.attributes[t],r=i.morphAttributes[t],a=i.morphTargetsRelative;n.fromBufferAttribute(s,e);let o=this.morphTargetInfluences;if(r&&o){Zs.setScalar(0);for(let l=0,c=r.length;l<c;l++){let d=o[l];if(d===0)continue;if(ia.fromBufferAttribute(r[l],e),a)Zs.addScaledVector(ia,d);else Zs.addScaledVector(ia.sub(n),d)}n.add(Zs)}return n}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,i=this.material,s=this.matrixWorld;if(i===void 0)return;if(n.boundingSphere===null)n.computeBoundingSphere();if(Gs.copy(n.boundingSphere),Gs.applyMatrix4(s),li.copy(t.ray).recast(t.near),Gs.containsPoint(li.origin)===!1){if(li.intersectSphere(Gs,Sl)===null)return;if(li.origin.distanceToSquared(Sl)>(t.far-t.near)**2)return}if(Ml.copy(s).invert(),li.copy(t.ray).applyMatrix4(Ml),n.boundingBox!==null){if(li.intersectsBox(n.boundingBox)===!1)return}this._computeIntersections(t,e,li)}_computeIntersections(t,e,n){let i,s=this.geometry,r=this.material,a=s.index,o=s.attributes.position,l=s.attributes.uv,c=s.attributes.uv1,d=s.attributes.normal,{groups:u,drawRange:h}=s;if(a!==null)if(Array.isArray(r))for(let f=0,x=u.length;f<x;f++){let y=u[f],m=r[y.materialIndex],g=Math.max(y.start,h.start),S=Math.min(a.count,Math.min(y.start+y.count,h.start+h.count));for(let A=g,w=S;A<w;A+=3){let T=a.getX(A),b=a.getX(A+1),p=a.getX(A+2);if(i=$s(this,m,t,n,l,c,d,T,b,p),i)i.faceIndex=Math.floor(A/3),i.face.materialIndex=y.materialIndex,e.push(i)}}else{let f=Math.max(0,h.start),x=Math.min(a.count,h.start+h.count);for(let y=f,m=x;y<m;y+=3){let g=a.getX(y),S=a.getX(y+1),A=a.getX(y+2);if(i=$s(this,r,t,n,l,c,d,g,S,A),i)i.faceIndex=Math.floor(y/3),e.push(i)}}else if(o!==void 0)if(Array.isArray(r))for(let f=0,x=u.length;f<x;f++){let y=u[f],m=r[y.materialIndex],g=Math.max(y.start,h.start),S=Math.min(o.count,Math.min(y.start+y.count,h.start+h.count));for(let A=g,w=S;A<w;A+=3){let T=A,b=A+1,p=A+2;if(i=$s(this,m,t,n,l,c,d,T,b,p),i)i.faceIndex=Math.floor(A/3),i.face.materialIndex=y.materialIndex,e.push(i)}}else{let f=Math.max(0,h.start),x=Math.min(o.count,h.start+h.count);for(let y=f,m=x;y<m;y+=3){let g=y,S=y+1,A=y+2;if(i=$s(this,r,t,n,l,c,d,g,S,A),i)i.faceIndex=Math.floor(y/3),e.push(i)}}}}function mu(t,e,n,i,s,r,a,o){let l;if(e.side===1)l=i.intersectTriangle(a,r,s,!0,o);else l=i.intersectTriangle(s,r,a,e.side===0,o);if(l===null)return null;Js.copy(o),Js.applyMatrix4(t.matrixWorld);let c=n.ray.origin.distanceTo(Js);if(c<n.near||c>n.far)return null;return{distance:c,point:Js.clone(),object:t}}function $s(t,e,n,i,s,r,a,o,l,c){t.getVertexAttribute("position",o,Ws),t.getVertexAttribute("position",l,ks),t.getVertexAttribute("position",c,Vs);let d=mu(t,e,n,i,Ws,ks,Vs,wl);if(d){let u=new z;if(Fn.getBarycoord(wl,Ws,ks,Vs,u),s)t.getVertexAttribute("uv",o,Xs),t.getVertexAttribute("uv",l,qs),t.getVertexAttribute("uv",c,Ys),d.uv=new Wt().addScaledVector(Xs,u.x).addScaledVector(qs,u.y).addScaledVector(Ys,u.z);if(r)t.getVertexAttribute("uv1",o,Xs),t.getVertexAttribute("uv1",l,qs),t.getVertexAttribute("uv1",c,Ys),d.uv1=new Wt().addScaledVector(Xs,u.x).addScaledVector(qs,u.y).addScaledVector(Ys,u.z);if(a){if(t.getVertexAttribute("normal",o,bl),t.getVertexAttribute("normal",l,El),t.getVertexAttribute("normal",c,Tl),d.normal=new z().addScaledVector(bl,u.x).addScaledVector(El,u.y).addScaledVector(Tl,u.z),d.normal.dot(i.direction)>0)d.normal.multiplyScalar(-1)}let h={a:o,b:l,c,normal:new z,materialIndex:0};Fn.getNormal(Ws,ks,Vs,h.normal),d.face=h,d.barycoord=u}return d}class Ji extends Ne{constructor(t=null,e=1,n=1,i,s,r,a,o,l=1003,c=1003,d,u){super(null,r,a,o,l,c,i,s,d,u);this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class _i extends un{constructor(t,e,n,i=1){super(t,e,n);this.isInstancedBufferAttribute=!0,this.meshPerAttribute=i}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}}var ci=new _s,gu=new Wt(0.5,0.5),Ks=new z;class Wi{constructor(t=new vn,e=new vn,n=new vn,i=new vn,s=new vn,r=new vn){this.planes=[t,e,n,i,s,r]}set(t,e,n,i,s,r){let a=this.planes;return a[0].copy(t),a[1].copy(e),a[2].copy(n),a[3].copy(i),a[4].copy(s),a[5].copy(r),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=2000,n=!1){let i=this.planes,s=t.elements,r=s[0],a=s[1],o=s[2],l=s[3],c=s[4],d=s[5],u=s[6],h=s[7],f=s[8],x=s[9],y=s[10],m=s[11],g=s[12],S=s[13],A=s[14],w=s[15];if(i[0].setComponents(l-r,h-c,m-f,w-g).normalize(),i[1].setComponents(l+r,h+c,m+f,w+g).normalize(),i[2].setComponents(l+a,h+d,m+x,w+S).normalize(),i[3].setComponents(l-a,h-d,m-x,w-S).normalize(),n)i[4].setComponents(o,u,y,A).normalize(),i[5].setComponents(l-o,h-u,m-y,w-A).normalize();else if(i[4].setComponents(l-o,h-u,m-y,w-A).normalize(),e===2000)i[5].setComponents(l+o,h+u,m+y,w+A).normalize();else if(e===2001)i[5].setComponents(o,u,y,A).normalize();else throw Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0){if(t.boundingSphere===null)t.computeBoundingSphere();ci.copy(t.boundingSphere).applyMatrix4(t.matrixWorld)}else{let e=t.geometry;if(e.boundingSphere===null)e.computeBoundingSphere();ci.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ci)}intersectsSprite(t){ci.center.set(0,0,0);let e=gu.distanceTo(t.center);return ci.radius=0.7071067811865476+e,ci.applyMatrix4(t.matrixWorld),this.intersectsSphere(ci)}intersectsSphere(t){let e=this.planes,n=t.center,i=-t.radius;for(let s=0;s<6;s++)if(e[s].distanceToPoint(n)<i)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let i=e[n];if(Ks.x=i.normal.x>0?t.max.x:t.min.x,Ks.y=i.normal.y>0?t.max.y:t.min.y,Ks.z=i.normal.z>0?t.max.z:t.min.z,i.distanceToPoint(Ks)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}var Al=new Qt;class _r{constructor(){this.coordinateSystem=2000,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,n=this._frustums;for(let i=0;i<e.length;i++){let s=e[i];if(Al.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),n[i]===void 0)n[i]=new Wi;n[i].setFromProjectionMatrix(Al,s.coordinateSystem,s.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,n=t._frustums;for(let i=0;i<t._count;i++){if(e[i]===void 0)e[i]=new Wi;e[i].copy(n[i])}return this._count=t._count,this}clone(){return new _r().copy(this)}}class vr extends Ne{constructor(t=[],e=301,n,i,s,r,a,o,l,c){super(t,e,n,i,s,r,a,o,l,c);this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}}class pn extends Ne{constructor(t,e,n=1014,i,s,r,a=1003,o=1003,l,c=1026,d=1){if(c!==1026&&c!==1027)throw Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:t,height:e,depth:d};super(u,i,s,r,a,o,c,n,l);this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new gs(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}}class yr extends pn{constructor(t,e=1014,n=301,i,s,r=1003,a=1003,o,l=1026){let c={width:t,height:t,depth:1},d=[c,c,c,c,c,c];super(t,t,e,n,i,s,r,a,o,l);this.image=d,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}}class Mr extends Ne{constructor(t=null){super();this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}}class $i extends Fe{constructor(t=1,e=1,n=1,i=1,s=1,r=1){super();this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:i,heightSegments:s,depthSegments:r};let a=this;i=Math.floor(i),s=Math.floor(s),r=Math.floor(r);let o=[],l=[],c=[],d=[],u=0,h=0;f("z","y","x",-1,-1,n,e,t,r,s,0),f("z","y","x",1,-1,n,e,-t,r,s,1),f("x","z","y",1,1,t,n,e,i,r,2),f("x","z","y",1,-1,t,n,-e,i,r,3),f("x","y","z",1,-1,t,e,n,i,s,4),f("x","y","z",-1,-1,t,e,-n,i,s,5),this.setIndex(o),this.setAttribute("position",new me(l,3)),this.setAttribute("normal",new me(c,3)),this.setAttribute("uv",new me(d,2));function f(x,y,m,g,S,A,w,T,b,p,M){let C=A/b,I=w/p,P=A/2,G=w/2,N=T/2,U=b+1,q=p+1,K=0,O=0,tt=new z;for(let k=0;k<q;k++){let J=k*I-G;for(let _t=0;_t<U;_t++){let gt=_t*C-P;tt[x]=gt*g,tt[y]=J*S,tt[m]=N,l.push(tt.x,tt.y,tt.z),tt[x]=0,tt[y]=0,tt[m]=T>0?1:-1,c.push(tt.x,tt.y,tt.z),d.push(_t/b),d.push(1-k/p),K+=1}}for(let k=0;k<p;k++)for(let J=0;J<b;J++){let _t=u+J+U*k,gt=u+J+U*(k+1),Q=u+(J+1)+U*(k+1),nt=u+(J+1)+U*k;o.push(_t,gt,nt),o.push(gt,Q,nt),O+=6}a.addGroup(h,O,M),h+=O,u+=K}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new $i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}}class vs extends Fe{constructor(t=1,e=1,n=1,i=1){super();this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:i};let s=t/2,r=e/2,a=Math.floor(n),o=Math.floor(i),l=a+1,c=o+1,d=t/a,u=e/o,h=[],f=[],x=[],y=[];for(let m=0;m<c;m++){let g=m*u-r;for(let S=0;S<l;S++){let A=S*d-s;f.push(A,-g,0),x.push(0,0,1),y.push(S/a),y.push(1-m/o)}}for(let m=0;m<o;m++)for(let g=0;g<a;g++){let S=g+l*m,A=g+l*(m+1),w=g+1+l*(m+1),T=g+1+l*m;h.push(S,A,T),h.push(A,w,T)}this.setIndex(h),this.setAttribute("position",new me(f,3)),this.setAttribute("normal",new me(x,3)),this.setAttribute("uv",new me(y,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new vs(t.width,t.height,t.widthSegments,t.heightSegments)}}function vi(t){let e={};for(let n in t){e[n]={};for(let i in t[n]){let s=t[n][i];if(Rl(s))if(s.isRenderTargetTexture)Lt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[n][i]=null;else e[n][i]=s.clone();else if(Array.isArray(s))if(Rl(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();e[n][i]=r}else e[n][i]=s.slice();else e[n][i]=s}}return e}function Be(t){let e={};for(let n=0;n<t.length;n++){let i=vi(t[n]);for(let s in i)e[s]=i[s]}return e}function Rl(t){return t&&(t.isColor||t.isMatrix3||t.isMatrix4||t.isVector2||t.isVector3||t.isVector4||t.isTexture||t.isQuaternion)}function xu(t){let e=[];for(let n=0;n<t.length;n++)e.push(t[n].clone());return e}function fo(t){let e=t.getRenderTarget();if(e===null)return t.outputColorSpace;if(e.isXRRenderTarget===!0)return e.texture.colorSpace;return Gt.workingColorSpace}var Nc={clone:vi,merge:Be},_u=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,vu=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class Gn extends Zi{constructor(t){super();if(this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=_u,this.fragmentShader=vu,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0)this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=vi(t.uniforms),this.uniformsGroups=xu(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let i in this.uniforms){let r=this.uniforms[i].value;if(r&&r.isTexture)e.uniforms[i]={type:"t",value:r.toJSON(t).uuid};else if(r&&r.isColor)e.uniforms[i]={type:"c",value:r.getHex()};else if(r&&r.isVector2)e.uniforms[i]={type:"v2",value:r.toArray()};else if(r&&r.isVector3)e.uniforms[i]={type:"v3",value:r.toArray()};else if(r&&r.isVector4)e.uniforms[i]={type:"v4",value:r.toArray()};else if(r&&r.isMatrix3)e.uniforms[i]={type:"m3",value:r.toArray()};else if(r&&r.isMatrix4)e.uniforms[i]={type:"m4",value:r.toArray()};else e.uniforms[i]={value:r}}if(Object.keys(this.defines).length>0)e.defines=this.defines;e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let i in this.extensions)if(this.extensions[i]===!0)n[i]=!0;if(Object.keys(n).length>0)e.extensions=n;return e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let n in t.uniforms){let i=t.uniforms[n];switch(this.uniforms[n]={},i.type){case"t":this.uniforms[n].value=e[i.value]||null;break;case"c":this.uniforms[n].value=new kt().setHex(i.value);break;case"v2":this.uniforms[n].value=new Wt().fromArray(i.value);break;case"v3":this.uniforms[n].value=new z().fromArray(i.value);break;case"v4":this.uniforms[n].value=new $t().fromArray(i.value);break;case"m3":this.uniforms[n].value=new Dt().fromArray(i.value);break;case"m4":this.uniforms[n].value=new Qt().fromArray(i.value);break;default:this.uniforms[n].value=i.value}}if(t.defines!==void 0)this.defines=t.defines;if(t.vertexShader!==void 0)this.vertexShader=t.vertexShader;if(t.fragmentShader!==void 0)this.fragmentShader=t.fragmentShader;if(t.glslVersion!==void 0)this.glslVersion=t.glslVersion;if(t.extensions!==void 0)for(let n in t.extensions)this.extensions[n]=t.extensions[n];if(t.lights!==void 0)this.lights=t.lights;if(t.clipping!==void 0)this.clipping=t.clipping;return this}}class ys extends Gn{constructor(t){super(t);this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class po extends Zi{constructor(t){super();this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}}class mo extends Zi{constructor(t){super();this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}}function Oi(t,e){if(!t||t.constructor===e)return t;if(typeof e.BYTES_PER_ELEMENT==="number")return new e(t);return Array.prototype.slice.call(t)}function Qs(t){return t!==void 0&&t.inTangents!==void 0&&t.outTangents!==void 0}class yi{constructor(t,e,n,i){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,i=e[n],s=e[n-1];n:{t:{let r;e:{i:if(!(t<i)){for(let a=n+2;;){if(i===void 0){if(t<s)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(s=i,i=e[++n],t<i)break t}r=e.length;break e}if(!(t>=s)){let a=e[1];if(t<a)n=2,s=a;for(let o=n-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===o)break;if(i=s,s=e[--n-1],t>=s)break t}r=n,n=0;break e}break n}while(n<r){let a=n+r>>>1;if(t<e[a])r=a;else n=a+1}if(i=e[n],s=e[n-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,s,i)}return this.interpolate_(n,s,t,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,i=this.valueSize,s=t*i;for(let r=0;r!==i;++r)e[r]=n[s+r];return e}interpolate_(){throw Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}}class go extends yi{constructor(t,e,n,i){super(t,e,n,i);this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:2400,endingEnd:2400}}intervalChanged_(t,e,n){let i=this.parameterPositions,s=t-2,r=t+1,a=i[s],o=i[r];if(a===void 0)switch(this.getSettings_().endingStart){case 2401:s=t,a=2*e-n;break;case 2402:s=i.length-2,a=e+i[s]-i[s+1];break;default:s=t,a=n}if(o===void 0)switch(this.getSettings_().endingEnd){case 2401:r=t,o=2*n-e;break;case 2402:r=1,o=n+i[1]-i[0];break;default:r=t-1,o=e}let l=(n-e)*0.5,c=this.valueSize;this._weightPrev=l/(e-a),this._weightNext=l/(o-n),this._offsetPrev=s*c,this._offsetNext=r*c}interpolate_(t,e,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=t*a,l=o-a,c=this._offsetPrev,d=this._offsetNext,u=this._weightPrev,h=this._weightNext,f=(n-e)/(i-e),x=f*f,y=x*f,m=-u*y+2*u*x-u*f,g=(1+u)*y+(-1.5-2*u)*x+(-0.5+u)*f+1,S=(-1-h)*y+(1.5+h)*x+0.5*f,A=h*y-h*x;for(let w=0;w!==a;++w)s[w]=m*r[c+w]+g*r[l+w]+S*r[o+w]+A*r[d+w];return s}}class xo extends yi{constructor(t,e,n,i){super(t,e,n,i)}interpolate_(t,e,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=t*a,l=o-a,c=(n-e)/(i-e),d=1-c;for(let u=0;u!==a;++u)s[u]=r[l+u]*d+r[o+u]*c;return s}}class _o extends yi{constructor(t,e,n,i){super(t,e,n,i)}interpolate_(t){return this.copySampleValue_(t-1)}}class vo extends yi{interpolate_(t,e,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=t*a,l=o-a,c=this.inTangents,d=this.outTangents;if(!c||!d){let f=(n-e)/(i-e),x=1-f;for(let y=0;y!==a;++y)s[y]=r[l+y]*x+r[o+y]*f;return s}let u=a*2,h=t-1;for(let f=0;f!==a;++f){let x=r[l+f],y=r[o+f],m=h*u+f*2,g=d[m],S=d[m+1],A=t*u+f*2,w=c[A],T=c[A+1],b=Mu(n,e,g,w,i);s[f]=Uc(b,x,S,T,y)}return s}}function Uc(t,e,n,i,s){let r=1-t;return r*r*r*e+3*r*r*t*n+3*r*t*t*i+t*t*t*s}function yu(t,e,n,i,s){let r=1-t;return 3*r*r*(n-e)+6*r*t*(i-n)+3*t*t*(s-i)}function Mu(t,e,n,i,s){let r=(t-e)/(s-e);for(let a=0;a<8;a++){let o=Uc(r,e,n,i,s)-t;if(Math.abs(o)<0.0000000001)break;let l=yu(r,e,n,i,s);if(Math.abs(l)<0.0000000001)break;r=Math.max(0,Math.min(1,r-o/l))}return r}class tn{constructor(t,e,n,i){if(t===void 0)throw Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Oi(e,this.TimeBufferType),this.values=Oi(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:Oi(t.times,Array),values:Oi(t.values,Array)};let i=t.getInterpolation();if(i!==t.DefaultInterpolation)n.interpolation=i;if(Qs(t.settings))n.settings={inTangents:Oi(t.settings.inTangents,Array),outTangents:Oi(t.settings.outTangents,Array)}}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new _o(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new xo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new go(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new vo(this.times,this.values,this.getValueSize(),t);if(this.settings)e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents;return e}setInterpolation(t){let e;switch(t){case 2300:e=this.InterpolantFactoryMethodDiscrete;break;case 2301:e=this.InterpolantFactoryMethodLinear;break;case 2302:e=this.InterpolantFactoryMethodSmooth;break;case 2303:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(n);return Lt("KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return 2300;case this.InterpolantFactoryMethodLinear:return 2301;case this.InterpolantFactoryMethodSmooth:return 2302;case this.InterpolantFactoryMethodBezier:return 2303}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,i=e.length;n!==i;++n)e[n]+=t;if(Qs(this.settings))Cl(this.settings.inTangents,t),Cl(this.settings.outTangents,t)}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,i=e.length;n!==i;++n)e[n]*=t;if(Qs(this.settings))Il(this.settings.inTangents,t),Il(this.settings.outTangents,t)}return this}trim(t,e){let n=this.times,i=n.length,s=0,r=i-1;while(s!==i&&n[s]<t)++s;while(r!==-1&&n[r]>e)--r;if(++r,s!==0||r!==i){if(s>=r)r=Math.max(r,1),s=r-1;let a=this.getValueSize();this.times=n.slice(s,r),this.values=this.values.slice(s*a,r*a)}return this}validate(){let t=!0,e=this.getValueSize();if(e-Math.floor(e)!==0)Ct("KeyframeTrack: Invalid value size in track.",this),t=!1;let n=this.times,i=this.values,s=n.length;if(s===0)Ct("KeyframeTrack: Track is empty.",this),t=!1;let r=null;for(let a=0;a!==s;a++){let o=n[a];if(typeof o==="number"&&isNaN(o)){Ct("KeyframeTrack: Time is not a valid number.",this,a,o),t=!1;break}if(r!==null&&r>o){Ct("KeyframeTrack: Out of order keys.",this,a,o,r),t=!1;break}r=o}if(i!==void 0){if(Zh(i))for(let a=0,o=i.length;a!==o;++a){let l=i[a];if(isNaN(l)){Ct("KeyframeTrack: Value is not a valid number.",this,a,l),t=!1;break}}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===2302,s=t.length-1,r=1;for(let a=1;a<s;++a){let o=!1,l=t[a],c=t[a+1];if(l!==c&&(a!==1||l!==t[0]))if(!i){let d=a*n,u=d-n,h=d+n;for(let f=0;f!==n;++f){let x=e[d+f];if(x!==e[u+f]||x!==e[h+f]){o=!0;break}}}else o=!0;if(o){if(a!==r){t[r]=t[a];let d=a*n,u=r*n;for(let h=0;h!==n;++h)e[u+h]=e[d+h]}++r}}if(s>0){t[r]=t[s];for(let a=s*n,o=r*n,l=0;l!==n;++l)e[o+l]=e[a+l];++r}if(r!==t.length)this.times=t.slice(0,r),this.values=e.slice(0,r*n);else this.times=t,this.values=e;return this}clone(){let t=this.times.slice(),e=this.values.slice(),i=new this.constructor(this.name,t,e);if(i.createInterpolant=this.createInterpolant,Qs(this.settings))i.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()};return i}}function Cl(t,e){for(let n=0,i=t.length;n!==i;n+=2)t[n]+=e}function Il(t,e){for(let n=0,i=t.length;n!==i;n+=2)t[n]*=e}tn.prototype.ValueTypeName="";tn.prototype.TimeBufferType=Float32Array;tn.prototype.ValueBufferType=Float32Array;tn.prototype.DefaultInterpolation=2301;class Mi extends tn{constructor(t,e,n){super(t,e,n)}}Mi.prototype.ValueTypeName="bool";Mi.prototype.ValueBufferType=Array;Mi.prototype.DefaultInterpolation=2300;Mi.prototype.InterpolantFactoryMethodLinear=void 0;Mi.prototype.InterpolantFactoryMethodSmooth=void 0;class yo extends tn{constructor(t,e,n,i){super(t,e,n,i)}}yo.prototype.ValueTypeName="color";class Mo extends tn{constructor(t,e,n,i){super(t,e,n,i)}}Mo.prototype.ValueTypeName="number";class So extends yi{constructor(t,e,n,i){super(t,e,n,i)}interpolate_(t,e,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=(n-e)/(i-e),l=t*a;for(let c=l+a;l!==c;l+=4)je.slerpFlat(s,0,r,l-a,r,l,o);return s}}class Sr extends tn{constructor(t,e,n,i){super(t,e,n,i)}InterpolantFactoryMethodLinear(t){return new So(this.times,this.values,this.getValueSize(),t)}}Sr.prototype.ValueTypeName="quaternion";Sr.prototype.InterpolantFactoryMethodSmooth=void 0;class Si extends tn{constructor(t,e,n){super(t,e,n)}}Si.prototype.ValueTypeName="string";Si.prototype.ValueBufferType=Array;Si.prototype.DefaultInterpolation=2300;Si.prototype.InterpolantFactoryMethodLinear=void 0;Si.prototype.InterpolantFactoryMethodSmooth=void 0;class bo extends tn{constructor(t,e,n,i){super(t,e,n,i)}}bo.prototype.ValueTypeName="vector";class Eo{constructor(t,e,n){let i=this,s=!1,r=0,a=0,o=void 0,l=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this._abortController=null,this.itemStart=function(c){if(a++,s===!1){if(i.onStart!==void 0)i.onStart(c,r,a)}s=!0},this.itemEnd=function(c){if(r++,i.onProgress!==void 0)i.onProgress(c,r,a);if(r===a){if(s=!1,i.onLoad!==void 0)i.onLoad()}},this.itemError=function(c){if(i.onError!==void 0)i.onError(c)},this.resolveURL=function(c){if(c=c.normalize("NFC"),o)return o(c);return c},this.setURLModifier=function(c){return o=c,this},this.addHandler=function(c,d){return l.push(c,d),this},this.removeHandler=function(c){let d=l.indexOf(c);if(d!==-1)l.splice(d,2);return this},this.getHandler=function(c){for(let d=0,u=l.length;d<u;d+=2){let h=l[d],f=l[d+1];if(h.global)h.lastIndex=0;if(h.test(c))return f}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){if(!this._abortController)this._abortController=new AbortController;return this._abortController}}var Fc=new Eo;class To{constructor(t){if(this.manager=t!==void 0?t:Fc,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let n=this;return new Promise(function(i,s){n.load(t,i,e,s)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}}To.DEFAULT_MATERIAL_NAME="__DEFAULT";var js=new z,tr=new je,_n=new z;class br extends En{constructor(){super();this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Qt,this.projectionMatrix=new Qt,this.projectionMatrixInverse=new Qt,this.coordinateSystem=2000,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){if(super.updateMatrixWorld(t),this.matrixWorld.decompose(js,tr,_n),_n.x===1&&_n.y===1&&_n.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(js,tr,_n.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){let i=super.updateWorldMatrix(t,e,n);if(this.matrixWorld.decompose(js,tr,_n),_n.x===1&&_n.y===1&&_n.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(js,tr,_n.set(1,1,1)).invert();return i}clone(){return new this.constructor().copy(this)}}var Zn=new z,Pl=new Wt,Ll=new Wt;class Qe extends br{constructor(t=50,e=1,n=0.1,i=2000){super();this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=0.5*this.getFilmHeight()/t;this.fov=nr*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Ur*0.5*this.fov);return 0.5*this.getFilmHeight()/t}getEffectiveFOV(){return nr*2*Math.atan(Math.tan(Ur*0.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){Zn.set(-1,-1,0.5).applyMatrix4(this.projectionMatrixInverse),e.set(Zn.x,Zn.y).multiplyScalar(-t/Zn.z),Zn.set(1,1,0.5).applyMatrix4(this.projectionMatrixInverse),n.set(Zn.x,Zn.y).multiplyScalar(-t/Zn.z)}getViewSize(t,e){return this.getViewBounds(t,Pl,Ll),e.subVectors(Ll,Pl)}setViewOffset(t,e,n,i,s,r){if(this.aspect=t/e,this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=i,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Ur*0.5*this.fov)/this.zoom,n=2*e,i=this.aspect*n,s=-0.5*i,r=this.view;if(this.view!==null&&this.view.enabled){let{fullWidth:o,fullHeight:l}=r;s+=r.offsetX*i/o,e-=r.offsetY*n/l,i*=r.width/o,n*=r.height/l}let a=this.filmOffset;if(a!==0)s+=t*a/this.getFilmWidth();this.projectionMatrix.makePerspective(s,s+i,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);if(e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null)e.object.view=Object.assign({},this.view);return e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}}class $n extends br{constructor(t=-1,e=1,n=1,i=-1,s=0.1,r=2000){super();this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=i,this.near=s,this.far=r,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,i,s,r){if(this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=i,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,s=n-t,r=n+t,a=i+e,o=i-e;if(this.view!==null&&this.view.enabled){let l=(this.right-this.left)/this.view.fullWidth/this.zoom,c=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=l*this.view.offsetX,r=s+l*this.view.width,a-=c*this.view.offsetY,o=a-c*this.view.height}this.projectionMatrix.makeOrthographic(s,r,a,o,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);if(e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null)e.object.view=Object.assign({},this.view);return e}}class Ms extends Fe{constructor(){super();this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}}var Bi=-90,zi=1;class Ss extends En{constructor(t,e,n){super();this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let i=new Qe(Bi,zi,t,e);i.layers=this.layers,this.add(i);let s=new Qe(Bi,zi,t,e);s.layers=this.layers,this.add(s);let r=new Qe(Bi,zi,t,e);r.layers=this.layers,this.add(r);let a=new Qe(Bi,zi,t,e);a.layers=this.layers,this.add(a);let o=new Qe(Bi,zi,t,e);o.layers=this.layers,this.add(o);let l=new Qe(Bi,zi,t,e);l.layers=this.layers,this.add(l)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,i,s,r,a,o]=e;for(let l of e)this.remove(l);if(t===2000)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),r.up.set(0,0,1),r.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),o.up.set(0,1,0),o.lookAt(0,0,-1);else if(t===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),r.up.set(0,0,-1),r.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),o.up.set(0,-1,0),o.lookAt(0,0,-1);else throw Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let l of e)this.add(l),l.updateMatrixWorld()}update(t,e){if(this.parent===null)this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:i}=this;if(this.coordinateSystem!==t.coordinateSystem)this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem();let[s,r,a,o,l,c]=this.children,d=t.getRenderTarget(),u=t.getActiveCubeFace(),h=t.getActiveMipmapLevel(),f=t.xr.enabled;t.xr.enabled=!1;let x=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let y=!1;if(t.isWebGLRenderer===!0)y=t.state.buffers.depth.getReversed();else y=t.reversedDepthBuffer;if(t.setRenderTarget(n,0,i),y&&t.autoClear===!1)t.clearDepth();if(t.render(e,s),t.setRenderTarget(n,1,i),y&&t.autoClear===!1)t.clearDepth();if(t.render(e,r),t.setRenderTarget(n,2,i),y&&t.autoClear===!1)t.clearDepth();if(t.render(e,a),t.setRenderTarget(n,3,i),y&&t.autoClear===!1)t.clearDepth();if(t.render(e,o),t.setRenderTarget(n,4,i),y&&t.autoClear===!1)t.clearDepth();if(t.render(e,l),n.texture.mipmapsAutoUpdate=x,t.setRenderTarget(n,5,i),y&&t.autoClear===!1)t.clearDepth();t.render(e,c),t.setRenderTarget(d,u,h),t.xr.enabled=f,n.texture.needsPMREMUpdate=!0}}class wo extends Qe{constructor(t=[]){super();this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}}var Ao="\\[\\]\\.:\\/",Su=new RegExp("["+Ao+"]","g"),Ro="[^"+Ao+"]",bu="[^"+Ao.replace("\\.","")+"]",Eu=/((?:WC+[\/:])*)/.source.replace("WC",Ro),Tu=/(WCOD+)?/.source.replace("WCOD",bu),wu=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Ro),Au=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Ro),Ru=new RegExp("^"+Eu+Tu+wu+Au+"$"),Cu=["material","materials","bones","map"],er=["__proto__","constructor","prototype"];class Oc{constructor(t,e,n){let i=n||Kt.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,i)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];if(i!==void 0)i.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,s=n.length;i!==s;++i)n[i].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}}class Kt{constructor(t,e,n){this.path=e,this.parsedPath=n||Kt.parseTrackName(e),this.node=Kt.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){if(!(t&&t.isAnimationObjectGroup))return new Kt(t,e,n);else return new Kt.Composite(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(Su,"")}static parseTrackName(t){let e=Ru.exec(t);if(e===null)throw Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let s=n.nodeName.substring(i+1);if(Cu.indexOf(s)!==-1)n.nodeName=n.nodeName.substring(0,i),n.objectName=s}if(n.propertyName===null||n.propertyName.length===0)throw Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(s){for(let r=0;r<s.length;r++){let a=s[r];if(a.name===e||a.uuid===e)return a;let o=n(a.children);if(o)return o}return null},i=n(t.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)t[e++]=n[i]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,{objectName:n,propertyName:i,propertyIndex:s}=e;if(!t)t=Kt.findNode(this.rootNode,e.nodeName),this.node=t;if(this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Lt("PropertyBinding: No target node found for track: "+this.path+".");return}if(er.includes(n)||er.includes(e.objectIndex)||er.includes(i)||er.includes(s)){Ct("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let l=e.objectIndex;switch(n){case"materials":if(!t.material){Ct("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Ct("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Ct("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let c=0;c<t.length;c++)if(t[c].name===l){l=c;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Ct("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Ct("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){Ct("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(l!==void 0){if(t[l]===void 0){Ct("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[l]}}let r=t[i];if(r===void 0){let l=e.nodeName;Ct("PropertyBinding: Trying to update property for track: "+l+"."+i+" but it wasn't found.",t);return}let a=this.Versioning.None;if(this.targetObject=t,t.isMaterial===!0)a=this.Versioning.NeedsUpdate;else if(t.isObject3D===!0)a=this.Versioning.MatrixWorldNeedsUpdate;let o=this.BindingType.Direct;if(s!==void 0){if(i==="morphTargetInfluences"){if(!t.geometry){Ct("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Ct("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}if(t.morphTargetDictionary[s]!==void 0)s=t.morphTargetDictionary[s]}if(r[s]===void 0){Ct("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}o=this.BindingType.ArrayElement,this.resolvedProperty=r,this.propertyIndex=s}else if(r.fromArray!==void 0&&r.toArray!==void 0)o=this.BindingType.HasFromToArray,this.resolvedProperty=r;else if(Array.isArray(r))o=this.BindingType.EntireArray,this.resolvedProperty=r;else this.propertyName=i;this.getValue=this.GetterByBindingType[o],this.setValue=this.SetterByBindingTypeAndVersioning[o][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}}Kt.Composite=Oc;Kt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Kt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Kt.prototype.GetterByBindingType=[Kt.prototype._getValue_direct,Kt.prototype._getValue_array,Kt.prototype._getValue_arrayElement,Kt.prototype._getValue_toArray];Kt.prototype.SetterByBindingTypeAndVersioning=[[Kt.prototype._setValue_direct,Kt.prototype._setValue_direct_setNeedsUpdate,Kt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Kt.prototype._setValue_array,Kt.prototype._setValue_array_setNeedsUpdate,Kt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Kt.prototype._setValue_arrayElement,Kt.prototype._setValue_arrayElement_setNeedsUpdate,Kt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Kt.prototype._setValue_fromArray,Kt.prototype._setValue_fromArray_setNeedsUpdate,Kt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var z0=new Float32Array(1);class Bc{static{this.prototype.isMatrix2=!0}constructor(t,e,n,i){if(this.elements=[1,0,0,1],t!==void 0)this.set(t,e,n,i)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let n=0;n<4;n++)this.elements[n]=t[n+e];return this}set(t,e,n,i){let s=this.elements;return s[0]=t,s[2]=e,s[1]=n,s[3]=i,this}}function Co(t,e,n,i){let s=Iu(i);switch(n){case 1021:return t*e;case 1028:return t*e/s.components*s.byteLength;case 1029:return t*e/s.components*s.byteLength;case 1030:return t*e*2/s.components*s.byteLength;case 1031:return t*e*2/s.components*s.byteLength;case 1022:return t*e*3/s.components*s.byteLength;case 1023:return t*e*4/s.components*s.byteLength;case 1033:return t*e*4/s.components*s.byteLength;case 33776:case 33777:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*8;case 33778:case 33779:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case 35841:case 35843:return Math.max(t,16)*Math.max(e,8)/4;case 35840:case 35842:return Math.max(t,8)*Math.max(e,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*8;case 37496:case 37490:case 37491:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case 37808:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case 37809:return Math.floor((t+4)/5)*Math.floor((e+3)/4)*16;case 37810:return Math.floor((t+4)/5)*Math.floor((e+4)/5)*16;case 37811:return Math.floor((t+5)/6)*Math.floor((e+4)/5)*16;case 37812:return Math.floor((t+5)/6)*Math.floor((e+5)/6)*16;case 37813:return Math.floor((t+7)/8)*Math.floor((e+4)/5)*16;case 37814:return Math.floor((t+7)/8)*Math.floor((e+5)/6)*16;case 37815:return Math.floor((t+7)/8)*Math.floor((e+7)/8)*16;case 37816:return Math.floor((t+9)/10)*Math.floor((e+4)/5)*16;case 37817:return Math.floor((t+9)/10)*Math.floor((e+5)/6)*16;case 37818:return Math.floor((t+9)/10)*Math.floor((e+7)/8)*16;case 37819:return Math.floor((t+9)/10)*Math.floor((e+9)/10)*16;case 37820:return Math.floor((t+11)/12)*Math.floor((e+9)/10)*16;case 37821:return Math.floor((t+11)/12)*Math.floor((e+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(t/4)*Math.ceil(e/4)*16;case 36283:case 36284:return Math.ceil(t/4)*Math.ceil(e/4)*8;case 36285:case 36286:return Math.ceil(t/4)*Math.ceil(e/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function Iu(t){switch(t){case 1009:case 1010:return{byteLength:1,components:1};case 1012:case 1011:case 1016:return{byteLength:2,components:1};case 1017:case 1018:return{byteLength:2,components:4};case 1014:case 1013:case 1015:return{byteLength:4,components:1};case 35902:case 35899:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${t}.`)}if(typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));if(typeof window<"u")if(window.__THREE__)Lt("WARNING: Multiple instances of Three.js being imported.");else window.__THREE__="188";function ah(){let t=null,e=!1,n=null,i=null;function s(r,a){i=t.requestAnimationFrame(s),n(r,a)}return{start:function(){if(e===!0)return;if(n===null)return;if(t===null)return;i=t.requestAnimationFrame(s),e=!0},stop:function(){if(t!==null)t.cancelAnimationFrame(i);e=!1},setAnimationLoop:function(r){n=r},setContext:function(r){t=r}}}function Pu(t){let e=new WeakMap;function n(l,c){let{array:d,usage:u}=l,h=d.byteLength,f=t.createBuffer();t.bindBuffer(c,f),t.bufferData(c,d,u),l.onUploadCallback();let x;if(d instanceof Float32Array)x=t.FLOAT;else if(typeof Float16Array<"u"&&d instanceof Float16Array)x=t.HALF_FLOAT;else if(d instanceof Uint16Array)x=t.UNSIGNED_SHORT;else if(d instanceof Int16Array)x=t.SHORT;else if(d instanceof Uint32Array)x=t.UNSIGNED_INT;else if(d instanceof Int32Array)x=t.INT;else if(d instanceof Int8Array)x=t.BYTE;else if(d instanceof Uint8Array)x=t.UNSIGNED_BYTE;else if(d instanceof Uint8ClampedArray)x=t.UNSIGNED_BYTE;else throw Error("THREE.WebGLAttributes: Unsupported buffer data format: "+d);return{buffer:f,type:x,bytesPerElement:d.BYTES_PER_ELEMENT,version:l.version,size:h}}function i(l,c,d){let{array:u,updateRanges:h}=c;if(t.bindBuffer(d,l),h.length===0)t.bufferSubData(d,0,u);else{h.sort(s);let f=0;for(let x=1;x<h.length;x++){let y=h[f],m=h[x];if(m.start<=y.start+y.count+1)y.count=Math.max(y.count,m.start+m.count-y.start);else++f,h[f]=m}h.length=f+1;for(let x=0,y=h.length;x<y;x++){let m=h[x];t.bufferSubData(d,m.start*u.BYTES_PER_ELEMENT,u,m.start,m.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){if(l.isInterleavedBufferAttribute)l=l.data;return e.get(l)}function a(l){if(l.isInterleavedBufferAttribute)l=l.data;let c=e.get(l);if(c)t.deleteBuffer(c.buffer),e.delete(l)}function o(l,c){if(l.isInterleavedBufferAttribute)l=l.data;if(l.isGLBufferAttribute){let u=e.get(l);if(!u||u.version<l.version)e.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let d=e.get(l);if(d===void 0)e.set(l,n(l,c));else if(d.version<l.version){if(d.size!==l.array.byteLength)throw Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(d.buffer,l,c),d.version=l.version}}return{get:r,remove:a,update:o}}var Lu=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Du=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Nu=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Uu=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Fu=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Ou=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Bu=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,zu=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Hu=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Gu=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Wu=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,ku=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Vu=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Xu=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,qu=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Yu=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Zu=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Ju=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,$u=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Ku=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,Qu=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,ju=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,td=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,ed=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,nd=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,id=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,sd=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,rd=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,ad=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,od="gl_FragColor = linearToOutputTexel( gl_FragColor );",ld=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,cd=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,hd=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,ud=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,dd=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,fd=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,pd=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,md=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,gd=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,xd=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,_d=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,vd=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,yd=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Md=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Sd=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,bd=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Ed=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Td=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,wd=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Ad=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Rd=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Cd=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,Id=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Pd=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Ld=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Dd=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,Nd=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Ud=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Fd=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Od=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Bd=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,zd=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Hd=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Gd=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Wd=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,kd=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Vd=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Xd=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,qd=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Yd=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Zd=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Jd=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,$d=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Kd=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Qd=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,jd=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,tf=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,ef=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,nf=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,sf=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,rf=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,af=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,of=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,lf=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,cf=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,hf=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,uf=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,df=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,ff=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,pf=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,mf=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,gf=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,xf=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,_f=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,vf=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,yf=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Mf=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Sf=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,bf=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Ef=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Tf=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,wf=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Af=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Rf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Cf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`;var If=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Pf=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Lf=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Df=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Nf=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Uf=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Ff=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Of=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Bf=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,zf=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Hf=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Gf=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,Wf=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,kf=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Vf=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Xf=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,qf=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Yf=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Zf=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Jf=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,$f=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Kf=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Qf=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,jf=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,tp=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ep=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,np=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,ip=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,sp=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,rp=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ap=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,op=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,lp=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,cp=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,hp=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,up=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Ot={alphahash_fragment:Lu,alphahash_pars_fragment:Du,alphamap_fragment:Nu,alphamap_pars_fragment:Uu,alphatest_fragment:Fu,alphatest_pars_fragment:Ou,aomap_fragment:Bu,aomap_pars_fragment:zu,batching_pars_vertex:Hu,batching_vertex:Gu,begin_vertex:Wu,beginnormal_vertex:ku,bsdfs:Vu,iridescence_fragment:Xu,bumpmap_pars_fragment:qu,clipping_planes_fragment:Yu,clipping_planes_pars_fragment:Zu,clipping_planes_pars_vertex:Ju,clipping_planes_vertex:$u,color_fragment:Ku,color_pars_fragment:Qu,color_pars_vertex:ju,color_vertex:td,common:ed,defaultnormal_vertex:nd,displacementmap_pars_vertex:id,displacementmap_vertex:sd,emissivemap_fragment:rd,emissivemap_pars_fragment:ad,colorspace_fragment:od,colorspace_pars_fragment:ld,envmap_fragment:cd,envmap_common_pars_fragment:hd,envmap_pars_fragment:ud,envmap_pars_vertex:dd,envmap_physical_pars_fragment:bd,envmap_vertex:fd,fog_vertex:pd,fog_pars_vertex:md,fog_fragment:gd,fog_pars_fragment:xd,gradientmap_pars_fragment:_d,lightmap_pars_fragment:vd,lights_lambert_fragment:yd,lights_lambert_pars_fragment:Md,lights_pars_begin:Sd,lights_toon_fragment:Ed,lights_toon_pars_fragment:Td,lights_phong_fragment:wd,lights_phong_pars_fragment:Ad,lights_physical_fragment:Rd,lights_physical_pars_fragment:Cd,lights_fragment_begin:Id,lights_fragment_maps:Pd,lights_fragment_end:Ld,lightprobes_pars_fragment:Dd,logdepthbuf_fragment:Nd,logdepthbuf_pars_fragment:Ud,logdepthbuf_pars_vertex:Fd,logdepthbuf_vertex:Od,map_fragment:Bd,map_pars_fragment:zd,map_particle_fragment:Hd,map_particle_pars_fragment:Gd,metalnessmap_fragment:Wd,metalnessmap_pars_fragment:kd,morphinstance_vertex:Vd,morphcolor_vertex:Xd,morphnormal_vertex:qd,morphtarget_pars_vertex:Yd,morphtarget_vertex:Zd,normal_fragment_begin:Jd,normal_fragment_maps:$d,normal_pars_fragment:Kd,normal_pars_vertex:Qd,normal_vertex:jd,normalmap_pars_fragment:tf,clearcoat_normal_fragment_begin:ef,clearcoat_normal_fragment_maps:nf,clearcoat_pars_fragment:sf,iridescence_pars_fragment:rf,opaque_fragment:af,packing:of,premultiplied_alpha_fragment:lf,project_vertex:cf,dithering_fragment:hf,dithering_pars_fragment:uf,roughnessmap_fragment:df,roughnessmap_pars_fragment:ff,shadowmap_pars_fragment:pf,shadowmap_pars_vertex:mf,shadowmap_vertex:gf,shadowmask_pars_fragment:xf,skinbase_vertex:_f,skinning_pars_vertex:vf,skinning_vertex:yf,skinnormal_vertex:Mf,specularmap_fragment:Sf,specularmap_pars_fragment:bf,tonemapping_fragment:Ef,tonemapping_pars_fragment:Tf,transmission_fragment:wf,transmission_pars_fragment:Af,uv_pars_fragment:Rf,uv_pars_vertex:Cf,uv_vertex:If,worldpos_vertex:Pf,background_vert:Lf,background_frag:Df,backgroundCube_vert:Nf,backgroundCube_frag:Uf,cube_vert:Ff,cube_frag:Of,depth_vert:Bf,depth_frag:zf,distance_vert:Hf,distance_frag:Gf,equirect_vert:Wf,equirect_frag:kf,linedashed_vert:Vf,linedashed_frag:Xf,meshbasic_vert:qf,meshbasic_frag:Yf,meshlambert_vert:Zf,meshlambert_frag:Jf,meshmatcap_vert:$f,meshmatcap_frag:Kf,meshnormal_vert:Qf,meshnormal_frag:jf,meshphong_vert:tp,meshphong_frag:ep,meshphysical_vert:np,meshphysical_frag:ip,meshtoon_vert:sp,meshtoon_frag:rp,points_vert:ap,points_frag:op,shadow_vert:lp,shadow_frag:cp,sprite_vert:hp,sprite_frag:up};class Rr extends Me{constructor(t=1,e={}){super(t,t,e);this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},i=[n,n,n,n,n,n];this.texture=new vr(i),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},i=new $i(5,5,5),s=new Gn({name:"CubemapFromEquirect",uniforms:vi(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:We,blending:hi});s.uniforms.tEquirect.value=e;let r=new Oe(i,s),a=e.minFilter;if(e.minFilter===qi)e.minFilter=ye;return new Ss(1,10,this).update(t,r),e.minFilter=a,r.geometry.dispose(),r.material.dispose(),this}clear(t,e=!0,n=!0,i=!0){let s=t.getRenderTarget();for(let r=0;r<6;r++)t.setRenderTarget(this,r),t.clear(e,n,i);t.setRenderTarget(s)}}class Do{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new Ss(1,10,null),this._boxMesh=new Oe(new $i(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let n;if(t.mapping===ui||t.mapping===Jn){if(this._cubemapMaterial===null)this._cubemapMaterial=Hc(this._name);n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1}else{if(this._equirectMaterial===null)this._equirectMaterial=zc(this._name);n=this._equirectMaterial}return n.uniforms.envMap.value=t,this.render(e,0,n),e}render(t,e,n){let i=this._boxMesh,s=this._cubeCamera;i.material=n,s.renderTarget=t,s.activeMipmapLevel=e;let r=t.width>>e;t.viewport.set(0,0,r,r),s.update(this._renderer,i),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){if(this._cubemapMaterial===null)this._cubemapMaterial=Hc(this._name),this._compileMaterial(this._cubemapMaterial)}compileEquirectangularShader(){if(this._equirectMaterial===null)this._equirectMaterial=zc(this._name),this._compileMaterial(this._equirectMaterial)}dispose(){if(this._cubemapMaterial!==null)this._cubemapMaterial.dispose();if(this._equirectMaterial!==null)this._equirectMaterial.dispose();this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}}function wr(t,e,n){return new Rr(t,{minFilter:qi,generateMipmaps:e,type:Ze,colorSpace:fs,depthBuffer:n})}function Ki(t,e,n){return new Gn({name:t,uniforms:e,vertexShader:Ot.cube_vert,fragmentShader:n,side:We,blending:hi,depthTest:!1,depthWrite:!1})}function zc(t){return Ki(t+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Hc(t){return Ki(t+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var dp=256,Gc=256,fp=512;class oh{constructor(t){this._cubeMapGenerator=new Do(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,n=null){let i=e*9-1,s=(i<0?Math.max(i+1,0):Math.pow(2,i))/64,r=Math.min(Math.max(fr(6/s),16),dp),a=Math.min(2*r,Gc),o=2/a,l=2/r,c=Math.max(Math.sqrt(Math.max(s*s-l*l/3-o*o/6,0)),0.25*l);if(n!==null&&n.width!==r)n.dispose(),n=null;if(n===null)n=wr(r,!1,!1),n.texture.minFilter=ye;let d=this._getSourceTarget(t);if(this._blurMaterial===null)this._blurMaterial=pp();let u=this._blurMaterial.uniforms;return u.envMap.value=d.texture,u.falloff.value=-0.5/(c*c),u.level.value=Math.log2(d.width/a),u.sourceSize.value=a,u.radius.value=r>16?Math.ceil(4*c/o):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){if(this._sourceTarget!==null)this._sourceTarget.dispose();if(this._blurMaterial!==null)this._blurMaterial.dispose();this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,i=t.mapping===ui||t.mapping===Jn?e[0].width||e[0].image.width:e.width/8,s=Math.min(Math.max(fr(i),Gc),fp);if(this._sourceTarget!==null&&this._sourceTarget.width!==s)this._sourceTarget.dispose(),this._sourceTarget=null;if(this._sourceTarget===null)this._sourceTarget=wr(s,!0,!1);return this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}}function pp(){return Ki("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var ft={common:{diffuse:{value:new kt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Dt},alphaMap:{value:null},alphaMapTransform:{value:new Dt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Dt}},envmap:{envMap:{value:null},envMapRotation:{value:new Dt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:0.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Dt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Dt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Dt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Dt},normalScale:{value:new Wt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Dt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Dt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Dt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Dt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:0.00025},fogNear:{value:1},fogFar:{value:2000},fogColor:{value:new kt(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new kt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Dt},alphaTest:{value:0},uvTransform:{value:new Dt}},sprite:{diffuse:{value:new kt(16777215)},opacity:{value:1},center:{value:new Wt(0.5,0.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Dt},alphaMap:{value:null},alphaMapTransform:{value:new Dt},alphaTest:{value:0}}},wn={basic:{uniforms:Be([ft.common,ft.specularmap,ft.envmap,ft.aomap,ft.lightmap,ft.fog]),vertexShader:Ot.meshbasic_vert,fragmentShader:Ot.meshbasic_frag},lambert:{uniforms:Be([ft.common,ft.specularmap,ft.envmap,ft.aomap,ft.lightmap,ft.emissivemap,ft.bumpmap,ft.normalmap,ft.displacementmap,ft.fog,ft.lights,{emissive:{value:new kt(0)},envMapIntensity:{value:1}}]),vertexShader:Ot.meshlambert_vert,fragmentShader:Ot.meshlambert_frag},phong:{uniforms:Be([ft.common,ft.specularmap,ft.envmap,ft.aomap,ft.lightmap,ft.emissivemap,ft.bumpmap,ft.normalmap,ft.displacementmap,ft.fog,ft.lights,{emissive:{value:new kt(0)},specular:{value:new kt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Ot.meshphong_vert,fragmentShader:Ot.meshphong_frag},standard:{uniforms:Be([ft.common,ft.envmap,ft.aomap,ft.lightmap,ft.emissivemap,ft.bumpmap,ft.normalmap,ft.displacementmap,ft.roughnessmap,ft.metalnessmap,ft.fog,ft.lights,{emissive:{value:new kt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Ot.meshphysical_vert,fragmentShader:Ot.meshphysical_frag},toon:{uniforms:Be([ft.common,ft.aomap,ft.lightmap,ft.emissivemap,ft.bumpmap,ft.normalmap,ft.displacementmap,ft.gradientmap,ft.fog,ft.lights,{emissive:{value:new kt(0)}}]),vertexShader:Ot.meshtoon_vert,fragmentShader:Ot.meshtoon_frag},matcap:{uniforms:Be([ft.common,ft.bumpmap,ft.normalmap,ft.displacementmap,ft.fog,{matcap:{value:null}}]),vertexShader:Ot.meshmatcap_vert,fragmentShader:Ot.meshmatcap_frag},points:{uniforms:Be([ft.points,ft.fog]),vertexShader:Ot.points_vert,fragmentShader:Ot.points_frag},dashed:{uniforms:Be([ft.common,ft.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Ot.linedashed_vert,fragmentShader:Ot.linedashed_frag},depth:{uniforms:Be([ft.common,ft.displacementmap]),vertexShader:Ot.depth_vert,fragmentShader:Ot.depth_frag},normal:{uniforms:Be([ft.common,ft.bumpmap,ft.normalmap,ft.displacementmap,{opacity:{value:1}}]),vertexShader:Ot.meshnormal_vert,fragmentShader:Ot.meshnormal_frag},sprite:{uniforms:Be([ft.sprite,ft.fog]),vertexShader:Ot.sprite_vert,fragmentShader:Ot.sprite_frag},background:{uniforms:{uvTransform:{value:new Dt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Ot.background_vert,fragmentShader:Ot.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Dt}},vertexShader:Ot.backgroundCube_vert,fragmentShader:Ot.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Ot.cube_vert,fragmentShader:Ot.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Ot.equirect_vert,fragmentShader:Ot.equirect_frag},distance:{uniforms:Be([ft.common,ft.displacementmap,{referencePosition:{value:new z},nearDistance:{value:1},farDistance:{value:1000}}]),vertexShader:Ot.distance_vert,fragmentShader:Ot.distance_frag},shadow:{uniforms:Be([ft.lights,ft.fog,{color:{value:new kt(0)},opacity:{value:1}}]),vertexShader:Ot.shadow_vert,fragmentShader:Ot.shadow_frag}};wn.physical={uniforms:Be([wn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Dt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Dt},clearcoatNormalScale:{value:new Wt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Dt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Dt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Dt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Dt},sheen:{value:0},sheenColor:{value:new kt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Dt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Dt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Dt},transmissionSamplerSize:{value:new Wt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Dt},attenuationDistance:{value:0},attenuationColor:{value:new kt(0)},specularColor:{value:new kt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Dt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Dt},anisotropyVector:{value:new Wt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Dt}}]),vertexShader:Ot.meshphysical_vert,fragmentShader:Ot.meshphysical_frag};var Er={r:0,b:0,g:0},mp=new Qt,lh=new Dt;lh.set(-1,0,0,0,1,0,0,0,1);function gp(t,e,n,i,s,r){let a=new kt(0),o=s===!0?0:1,l,c,d=null,u=0,h=null,f=new WeakMap,x=null;function y(T){let b=T.isScene===!0?T.background:null;if(b&&b.isTexture){let p=b.mapping;if((p===ui||p===Jn||p===hs||p===us)&&T.backgroundBlurriness>0&&b.isPMREMTexture===!1)b=m(T);else b=e.get(b)}return b}function m(T){let b=T.background,p=f.get(T);if(p===void 0)p={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){p.texture.removeEventListener("dispose",p.onTextureDispose),p.texture=null,p.renderTarget.dispose(),p.renderTarget=null}},f.set(T,p);let M=T.backgroundBlurriness;if(p.texture!==b||p.version!==b.pmremVersion||p.blurriness!==M){let C=b.image;if(!(C&&(b.isCubeTexture===!0?C.length===6&&C.includes(void 0)===!1:C.height>0)))return null;if(x===null)x=new oh(t);if(p.renderTarget=x.fromTexture(b,M,p.renderTarget),p.texture!==b){if(p.texture!==null)p.texture.removeEventListener("dispose",p.onTextureDispose);b.addEventListener("dispose",p.onTextureDispose),p.texture=b}p.version=b.pmremVersion,p.blurriness=M}return p.renderTarget.texture}function g(T){let b=!1,p=y(T);if(p===null)A(a,o);else if(p&&p.isColor)A(p,1),b=!0;let M=t.xr.getEnvironmentBlendMode();if(M==="additive")n.buffers.color.setClear(0,0,0,1,r);else if(M==="alpha-blend")n.buffers.color.setClear(0,0,0,0,r);if(t.autoClear||b)n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil)}function S(T,b){let p=y(b);if(p&&p.isCubeTexture){if(c===void 0)c=new Oe(new $i(1,1,1),new Gn({name:"BackgroundCubeMaterial",uniforms:vi(wn.backgroundCube.uniforms),vertexShader:wn.backgroundCube.vertexShader,fragmentShader:wn.backgroundCube.fragmentShader,side:We,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,C,I){this.matrixWorld.copyPosition(I.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c);if(c.material.uniforms.envMap.value=p,c.material.uniforms.backgroundBlurriness.value=b.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(mp.makeRotationFromEuler(b.backgroundRotation)).transpose(),p.isRenderTargetTexture===!1)c.material.uniforms.backgroundRotation.value.premultiply(lh);if(c.material.toneMapped=Gt.getTransfer(p.colorSpace)!==ne,d!==p||u!==p.version||h!==t.toneMapping)c.material.needsUpdate=!0,d=p,u=p.version,h=t.toneMapping;c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null)}else if(p&&p.isTexture){if(l===void 0)l=new Oe(new vs(2,2),new Gn({name:"BackgroundMaterial",uniforms:vi(wn.background.uniforms),vertexShader:wn.background.vertexShader,fragmentShader:wn.background.fragmentShader,side:Vi,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l);if(l.material.uniforms.t2D.value=p,l.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,l.material.toneMapped=Gt.getTransfer(p.colorSpace)!==ne,p.matrixAutoUpdate===!0)p.updateMatrix();if(l.material.uniforms.uvTransform.value.copy(p.matrix),d!==p||u!==p.version||h!==t.toneMapping)l.material.needsUpdate=!0,d=p,u=p.version,h=t.toneMapping;l.layers.enableAll(),T.unshift(l,l.geometry,l.material,0,0,null)}}function A(T,b){T.getRGB(Er,fo(t)),n.buffers.color.setClear(Er.r,Er.g,Er.b,b,r)}function w(){if(c!==void 0)c.geometry.dispose(),c.material.dispose(),c=void 0;if(l!==void 0)l.geometry.dispose(),l.material.dispose(),l=void 0;if(f=new WeakMap,x!==null)x.dispose(),x=null}return{getClearColor:function(){return a},setClearColor:function(T,b=1){a.set(T),o=b,A(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(T){o=T,A(a,o)},render:g,addToRenderList:S,dispose:w}}function xp(t,e){let n=t.getParameter(t.MAX_VERTEX_ATTRIBS),i={},s=h(null),r=s,a=!1;function o(P,G,N,U,q){let K=!1,O=u(P,U,N,G);if(r!==O)r=O,c(r.object);if(K=f(P,U,N,q),K)x(P,U,N,q);if(q!==null)e.update(q,t.ELEMENT_ARRAY_BUFFER);if(K||a){if(a=!1,w(P,G,N,U),q!==null)t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,e.get(q).buffer)}}function l(){return t.createVertexArray()}function c(P){return t.bindVertexArray(P)}function d(P){return t.deleteVertexArray(P)}function u(P,G,N,U){let q=U.wireframe===!0,K=i[G.id];if(K===void 0)K={},i[G.id]=K;let O=P.isInstancedMesh===!0?P.id:0,tt=K[O];if(tt===void 0)tt={},K[O]=tt;let k=tt[N.id];if(k===void 0)k={},tt[N.id]=k;let J=k[q];if(J===void 0)J=h(l()),k[q]=J;return J}function h(P){let G=[],N=[],U=[];for(let q=0;q<n;q++)G[q]=0,N[q]=0,U[q]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:G,enabledAttributes:N,attributeDivisors:U,object:P,attributes:{},index:null}}function f(P,G,N,U){let q=r.attributes,K=G.attributes,O=0,tt=N.getAttributes();for(let k in tt)if(tt[k].location>=0){let _t=q[k],gt=K[k];if(gt===void 0){if(k==="instanceMatrix"&&P.instanceMatrix)gt=P.instanceMatrix;if(k==="instanceColor"&&P.instanceColor)gt=P.instanceColor}if(_t===void 0)return!0;if(_t.attribute!==gt)return!0;if(gt&&_t.data!==gt.data)return!0;O++}if(r.attributesNum!==O)return!0;if(r.index!==U)return!0;return!1}function x(P,G,N,U){let q={},K=G.attributes,O=0,tt=N.getAttributes();for(let k in tt)if(tt[k].location>=0){let _t=K[k];if(_t===void 0){if(k==="instanceMatrix"&&P.instanceMatrix)_t=P.instanceMatrix;if(k==="instanceColor"&&P.instanceColor)_t=P.instanceColor}let gt={};if(gt.attribute=_t,_t&&_t.data)gt.data=_t.data;q[k]=gt,O++}r.attributes=q,r.attributesNum=O,r.index=U}function y(){let P=r.newAttributes;for(let G=0,N=P.length;G<N;G++)P[G]=0}function m(P){g(P,0)}function g(P,G){let N=r.newAttributes,U=r.enabledAttributes,q=r.attributeDivisors;if(N[P]=1,U[P]===0)t.enableVertexAttribArray(P),U[P]=1;if(q[P]!==G)t.vertexAttribDivisor(P,G),q[P]=G}function S(){let P=r.newAttributes,G=r.enabledAttributes;for(let N=0,U=G.length;N<U;N++)if(G[N]!==P[N])t.disableVertexAttribArray(N),G[N]=0}function A(P,G,N,U,q,K,O){if(O===!0)t.vertexAttribIPointer(P,G,N,q,K);else t.vertexAttribPointer(P,G,N,U,q,K)}function w(P,G,N,U){y();let q=U.attributes,K=N.getAttributes(),O=G.defaultAttributeValues;for(let tt in K){let k=K[tt];if(k.location>=0){let J=q[tt];if(J===void 0){if(tt==="instanceMatrix"&&P.instanceMatrix)J=P.instanceMatrix;if(tt==="instanceColor"&&P.instanceColor)J=P.instanceColor}if(J!==void 0){let _t=J.normalized,gt=J.itemSize,Q=e.get(J);if(Q===void 0)continue;let{buffer:nt,type:vt,bytesPerElement:Tt}=Q,wt=vt===t.INT||vt===t.UNSIGNED_INT||J.gpuType===xa;if(J.isInterleavedBufferAttribute){let yt=J.data,Yt=yt.isInterleavedBuffer===!0?yt.stride:yt.itemSize,zt=J.offset;if(yt.isInstancedInterleavedBuffer||yt.isInstancedBufferAttribute){for(let Ut=0;Ut<k.locationSize;Ut++)g(k.location+Ut,yt.meshPerAttribute);if(P.isInstancedMesh!==!0&&U._maxInstanceCount===void 0)U._maxInstanceCount=yt.meshPerAttribute*yt.count}else for(let Ut=0;Ut<k.locationSize;Ut++)m(k.location+Ut);t.bindBuffer(t.ARRAY_BUFFER,nt);for(let Ut=0;Ut<k.locationSize;Ut++)A(k.location+Ut,gt/k.locationSize,vt,_t,Yt*Tt,(zt+gt/k.locationSize*Ut)*Tt,wt)}else{if(J.isInstancedBufferAttribute){for(let yt=0;yt<k.locationSize;yt++)g(k.location+yt,J.meshPerAttribute);if(P.isInstancedMesh!==!0&&U._maxInstanceCount===void 0)U._maxInstanceCount=J.meshPerAttribute*J.count}else for(let yt=0;yt<k.locationSize;yt++)m(k.location+yt);t.bindBuffer(t.ARRAY_BUFFER,nt);for(let yt=0;yt<k.locationSize;yt++)A(k.location+yt,gt/k.locationSize,vt,_t,gt*Tt,gt/k.locationSize*yt*Tt,wt)}}else if(O!==void 0){let _t=O[tt];if(_t!==void 0)switch(_t.length){case 2:t.vertexAttrib2fv(k.location,_t);break;case 3:t.vertexAttrib3fv(k.location,_t);break;case 4:t.vertexAttrib4fv(k.location,_t);break;default:t.vertexAttrib1fv(k.location,_t)}}}}S()}function T(){C();for(let P in i){let G=i[P];for(let N in G){let U=G[N];for(let q in U){let K=U[q];for(let O in K)d(K[O].object),delete K[O];delete U[q]}}delete i[P]}}function b(P){if(i[P.id]===void 0)return;let G=i[P.id];for(let N in G){let U=G[N];for(let q in U){let K=U[q];for(let O in K)d(K[O].object),delete K[O];delete U[q]}}delete i[P.id]}function p(P){for(let G in i){let N=i[G];for(let U in N){let q=N[U];if(q[P.id]===void 0)continue;let K=q[P.id];for(let O in K)d(K[O].object),delete K[O];delete q[P.id]}}}function M(P){for(let G in i){let N=i[G],U=P.isInstancedMesh===!0?P.id:0,q=N[U];if(q===void 0)continue;for(let K in q){let O=q[K];for(let tt in O)d(O[tt].object),delete O[tt];delete q[K]}if(delete N[U],Object.keys(N).length===0)delete i[G]}}function C(){if(I(),a=!0,r===s)return;r=s,c(r.object)}function I(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:C,resetDefaultState:I,dispose:T,releaseStatesOfGeometry:b,releaseStatesOfObject:M,releaseStatesOfProgram:p,initAttributes:y,enableAttribute:m,disableUnusedAttributes:S}}function _p(t,e,n){let i;function s(l){i=l}function r(l,c){t.drawArrays(i,l,c),n.update(c,i,1)}function a(l,c,d){if(d===0)return;t.drawArraysInstanced(i,l,c,d),n.update(c,i,d)}function o(l,c,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,d);let h=0;for(let f=0;f<d;f++)h+=c[f];n.update(h,i,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function vp(t,e,n,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let p=e.get("EXT_texture_filter_anisotropic");s=t.getParameter(p.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(p){if(p!==fn&&i.convert(p)!==t.getParameter(t.IMPLEMENTATION_COLOR_READ_FORMAT))return!1;return!0}function o(p){let M=p===Ze&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));if(p!==Ye&&p!==bn&&!M&&i.convert(p)!==t.getParameter(t.IMPLEMENTATION_COLOR_READ_TYPE))return!1;return!0}function l(p){if(p==="highp"){if(t.getShaderPrecisionFormat(t.VERTEX_SHADER,t.HIGH_FLOAT).precision>0&&t.getShaderPrecisionFormat(t.FRAGMENT_SHADER,t.HIGH_FLOAT).precision>0)return"highp";p="mediump"}if(p==="mediump"){if(t.getShaderPrecisionFormat(t.VERTEX_SHADER,t.MEDIUM_FLOAT).precision>0&&t.getShaderPrecisionFormat(t.FRAGMENT_SHADER,t.MEDIUM_FLOAT).precision>0)return"mediump"}return"lowp"}let c=n.precision!==void 0?n.precision:"highp",d=l(c);if(d!==c)Lt("WebGLRenderer:",c,"not supported, using",d,"instead."),c=d;let u=n.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),h=n.logarithmicDepthBuffer===!0&&u===!1;if(n.reversedDepthBuffer===!0&&u===!1)Lt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");if(n.logarithmicDepthBuffer===!0&&u===!0)Lt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=t.getParameter(t.MAX_TEXTURE_IMAGE_UNITS),x=t.getParameter(t.MAX_VERTEX_TEXTURE_IMAGE_UNITS),y=t.getParameter(t.MAX_TEXTURE_SIZE),m=t.getParameter(t.MAX_CUBE_MAP_TEXTURE_SIZE),g=t.getParameter(t.MAX_VERTEX_ATTRIBS),S=t.getParameter(t.MAX_VERTEX_UNIFORM_VECTORS),A=t.getParameter(t.MAX_VARYING_VECTORS),w=t.getParameter(t.MAX_FRAGMENT_UNIFORM_VECTORS),T=t.getParameter(t.MAX_SAMPLES),b=t.getParameter(t.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:h,reversedDepthBuffer:u,maxTextures:f,maxVertexTextures:x,maxTextureSize:y,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:S,maxVaryings:A,maxFragmentUniforms:w,maxSamples:T,samples:b}}function yp(t){let e=this,n=null,i=0,s=!1,r=!1,a=new vn,o=new Dt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,h){let f=u.length!==0||h||i!==0||s;return s=h,i=u.length,f},this.beginShadows=function(){r=!0,d(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,h){n=d(u,h,0)},this.setState=function(u,h,f){let{clippingPlanes:x,clipIntersection:y,clipShadows:m}=u,g=t.get(u);if(!s||x===null||x.length===0||r&&!m)if(r)d(null);else c();else{let S=r?0:i,A=S*4,w=g.clippingState||null;l.value=w,w=d(x,h,A,f);for(let T=0;T!==A;++T)w[T]=n[T];g.clippingState=w,this.numIntersection=y?this.numPlanes:0,this.numPlanes+=S}};function c(){if(l.value!==n)l.value=n,l.needsUpdate=i>0;e.numPlanes=i,e.numIntersection=0}function d(u,h,f,x){let y=u!==null?u.length:0,m=null;if(y!==0){if(m=l.value,x!==!0||m===null){let g=f+y*4,S=h.matrixWorldInverse;if(o.getNormalMatrix(S),m===null||m.length<g)m=new Float32Array(g);for(let A=0,w=f;A!==y;++A,w+=4)a.copy(u[A]).applyMatrix4(S,o),a.normal.toArray(m,w),m[w+3]=a.constant}l.value=m,l.needsUpdate=!0}return e.numPlanes=y,e.numIntersection=0,m}}var Wc=256,Mp=3,Sp=20,ch=256,hh=16,bp=3,Ep=new z,Tp=new kt;class Ar{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Do(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,n=0.1,i=100,s={}){let{size:r=256,position:a=Ep}=s,o=this._renderer;this._setSize(r);let l=this._allocateTarget(),c=this._getSourceTarget(!0);if(e>0)c.texture.mipmapsAutoUpdate=!1;let{autoClear:d,autoClearColor:u,autoClearDepth:h,autoClearStencil:f}=o,x=t.background;if(o.autoClear=!0,o.autoClearColor=!0,o.autoClearDepth=!0,o.autoClearStencil=!0,x===null)t.background=o.getClearColor(Tp);let y=new Ss(n,i,c);if(y.position.copy(a),y.update(o,t),o.autoClear=d,o.autoClearColor=u,o.autoClearDepth=h,o.autoClearStencil=f,t.background=x,e>0)c.texture.mipmapsAutoUpdate=!0,this._blur(l,e);return this._applyPMREM(l),l}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){if(this._sourceTarget!==null)this._sourceTarget.dispose();if(this._blurMaterial!==null)this._blurMaterial.dispose();if(this._ggxMaterial!==null)this._ggxMaterial.dispose();if(this._integrationMaterial!==null)this._integrationMaterial.dispose();this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(Wc,fr(t))}_fromTexture(t,e){if(t.mapping===ui||t.mapping===Jn)this._setSize(t.image.length===0?Wc:t.image[0].width||t.image[0].image.width);else this._setSize(t.image.width/4);let n=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let t=this._cubeSize,e=wr(t,!1,!1),n=Math.log2(t)-Mp;for(let i=0;i<=n;i++)e.texture.mipmaps.push({width:t>>i,height:t>>i});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,n=this._sourceTarget;if(n===null||n.width!==e||t&&n.depthBuffer===!1){if(n!==null)n.dispose();this._sourceTarget=wr(e,!0,t)}return this._sourceTarget}_applyPMREM(t){if(this._ggxMaterial===null)this._ggxMaterial=wp(),this._integrationMaterial=Ap();let e=this._cubeSize,n=t.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let s=this._integrationMaterial.uniforms;s.envMap.value=this._sourceTarget.texture,s.sourceLod.value=Math.log2(e/hh);for(let r=0;r<=n;r++){let a=Ar.lodToRoughness(r,n);if(r>n-bp)s.roughness.value=a,this._cubeMapGenerator.render(t,r,this._integrationMaterial);else{let o=a>0?Math.log2(e)+0.5*Math.log2(6/(ch*Math.pow(a,4)))+0.5:0;i.roughness.value=a,i.lodBias.value=o,this._cubeMapGenerator.render(t,r,this._ggxMaterial)}}}_blur(t,e){if(this._blurMaterial===null)this._blurMaterial=Rp();let n=this._blurMaterial,i=n.uniforms,s=this._sourceTarget;i.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,i.envMap.value=s.texture,this._cubeMapGenerator.render(t,0,n),i.envMap.value=t.texture,this._cubeMapGenerator.render(s,0,n)}}function wp(){return Ki("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${ch}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Ap(){return Ki("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:hh}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Rp(){return Ki("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Sp}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function Cp(t){let e=new WeakMap,n=new WeakMap,i=null;function s(h,f=!1){if(h===null||h===void 0)return null;if(f)return a(h);return r(h)}function r(h){if(h&&h.isTexture){let f=h.mapping;if(f===hs||f===us)if(e.has(h)){let x=e.get(h).texture;return o(x,h.mapping)}else{let x=h.image;if(x&&x.height>0){let y=new Rr(x.height);return y.fromEquirectangularTexture(t,h),e.set(h,y),h.addEventListener("dispose",c),o(y.texture,h.mapping)}else return null}}return h}function a(h){if(h&&h.isTexture&&h.isPMREMTexture!==!0){let f=h.mapping,x=f===hs||f===us,y=f===ui||f===Jn;if(x||y){let m=n.get(h),g=m!==void 0?m.texture.pmremVersion:0;if(h.isRenderTargetTexture&&h.pmremVersion!==g){if(i===null)i=new Ar(t);return m=x?i.fromEquirectangular(h,m):i.fromCubemap(h,m),m.texture.pmremVersion=h.pmremVersion,n.set(h,m),m.texture}else if(m!==void 0)return m.texture;else{let S=h.image;if(x&&S&&S.height>0||y&&S&&l(S)){if(i===null)i=new Ar(t);return m=x?i.fromEquirectangular(h):i.fromCubemap(h),m.texture.pmremVersion=h.pmremVersion,n.set(h,m),h.addEventListener("dispose",d),m.texture}else return null}}}return h}function o(h,f){if(f===hs)h.mapping=ui;else if(f===us)h.mapping=Jn;return h}function l(h){let f=0,x=6;for(let y=0;y<x;y++)if(h[y]!==void 0)f++;return f===x}function c(h){let f=h.target;f.removeEventListener("dispose",c);let x=e.get(f);if(x!==void 0)e.delete(f),x.dispose()}function d(h){let f=h.target;f.removeEventListener("dispose",d);let x=n.get(f);if(x!==void 0)n.delete(f),x.dispose()}function u(){if(e=new WeakMap,n=new WeakMap,i!==null)i.dispose(),i=null}return{get:s,dispose:u}}function Ip(t){let e={};function n(i){if(e[i]!==void 0)return e[i];let s=t.getExtension(i);return e[i]=s,s}return{has:function(i){return n(i)!==null},init:function(){n("EXT_color_buffer_float"),n("WEBGL_clip_cull_distance"),n("OES_texture_float_linear"),n("EXT_color_buffer_half_float"),n("WEBGL_multisampled_render_to_texture"),n("WEBGL_render_shared_exponent")},get:function(i){let s=n(i);if(s===null)yn("WebGLRenderer: "+i+" extension not supported.");return s}}}function Pp(t,e,n,i){let s={},r=new WeakMap,a=new FinalizationRegistry((x)=>delete s[x]);function o(x){l(x.target)}function l(x){if(x.index!==null)e.remove(x.index);for(let m in x.attributes)e.remove(x.attributes[m]);x.removeEventListener("dispose",o),delete s[x.id],a.unregister(x);let y=r.get(x);if(y)e.remove(y),r.delete(x);if(i.releaseStatesOfGeometry(x),x.isInstancedBufferGeometry===!0)delete x._maxInstanceCount;n.memory.geometries--}function c(x,y){if(s[y.id]!==void 0)return y;return y.addEventListener("dispose",o),s[y.id]=new WeakRef(y),a.register(y,y.id,y),n.memory.geometries++,y}function d(x){let y=x.attributes;for(let m in y)e.update(y[m],t.ARRAY_BUFFER)}function u(x){let y=x.index,m=x.attributes.position,g=0;if(m===void 0)return;let S=y!==null?y.count:m.count-1,w=new(m.count>=65535?xr:gr)(Math.ceil(S/3)*6,1),T=w.array;if(y!==null){let p=y.array;g=y.version;for(let M=0,C=0;M<S;M+=3){let I=p[M+0],P=p[M+1],G=p[M+2];T[C++]=I,T[C++]=P,T[C++]=P,T[C++]=G,T[C++]=G,T[C++]=I}}else{g=m.version;for(let p=0,M=0;p<S;p+=3){let C=p+0,I=p+1,P=p+2;T[M++]=C,T[M++]=I,T[M++]=I,T[M++]=P,T[M++]=P,T[M++]=C}}w.version=g;let b=r.get(x);if(b)e.remove(b);r.set(x,w)}function h(x){let y=r.get(x);if(y){let m=x.index;if(m!==null){if(y.version<m.version)u(x)}}else u(x);return r.get(x)}function f(){for(let x in s){let y=s[x].deref();if(y!==void 0)l(y)}}return{get:c,update:d,getWireframeAttribute:h,dispose:f}}function Lp(t,e,n){let i;function s(u){i=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,h){t.drawElements(i,h,r,u*a),n.update(h,i,1)}function c(u,h,f){if(f===0)return;t.drawElementsInstanced(i,h,r,u*a,f),n.update(h,i,f)}function d(u,h,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,h,0,r,u,0,f);let y=0;for(let m=0;m<f;m++)y+=h[m];n.update(y,i,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=d}function Dp(t){let e={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(n.calls++,a){case t.TRIANGLES:n.triangles+=o*(r/3);break;case t.LINES:n.lines+=o*(r/2);break;case t.LINE_STRIP:n.lines+=o*(r-1);break;case t.LINE_LOOP:n.lines+=o*r;break;case t.POINTS:n.points+=o*r;break;default:Ct("WebGLInfo: Unknown draw mode:",a);break}}function s(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:e,render:n,programs:null,autoReset:!0,reset:s,update:i}}function Np(t,e,n){let i=new WeakMap,s=new $t;function r(a,o,l){let c=a.morphTargetInfluences,d=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=d!==void 0?d.length:0,h=i.get(o);if(h===void 0||h.count!==u){let C=function(){p.dispose(),i.delete(o),o.removeEventListener("dispose",C)};if(h!==void 0)h.texture.dispose();let f=o.morphAttributes.position!==void 0,x=o.morphAttributes.normal!==void 0,y=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],S=o.morphAttributes.color||[],A=0;if(f===!0)A=1;if(x===!0)A=2;if(y===!0)A=3;let w=o.attributes.position.count*A,T=1;if(w>e.maxTextureSize)T=Math.ceil(w/e.maxTextureSize),w=e.maxTextureSize;let b=new Float32Array(w*T*4*u),p=new pr(b,w,T,u);p.type=bn,p.needsUpdate=!0;let M=A*4;for(let I=0;I<u;I++){let P=m[I],G=g[I],N=S[I],U=w*T*4*I;for(let q=0;q<P.count;q++){let K=q*M;if(f===!0)s.fromBufferAttribute(P,q),b[U+K+0]=s.x,b[U+K+1]=s.y,b[U+K+2]=s.z,b[U+K+3]=0;if(x===!0)s.fromBufferAttribute(G,q),b[U+K+4]=s.x,b[U+K+5]=s.y,b[U+K+6]=s.z,b[U+K+7]=0;if(y===!0)s.fromBufferAttribute(N,q),b[U+K+8]=s.x,b[U+K+9]=s.y,b[U+K+10]=s.z,b[U+K+11]=N.itemSize===4?s.w:1}}h={count:u,texture:p,size:new Wt(w,T)},i.set(o,h),o.addEventListener("dispose",C)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(t,"morphTexture",a.morphTexture,n);else{let f=0;for(let y=0;y<c.length;y++)f+=c[y];let x=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(t,"morphTargetBaseInfluence",x),l.getUniforms().setValue(t,"morphTargetInfluences",c)}l.getUniforms().setValue(t,"morphTargetsTexture",h.texture,n),l.getUniforms().setValue(t,"morphTargetsTextureSize",h.size)}return{update:r}}function Up(t,e,n,i,s){let r=new WeakMap;function a(c){let d=s.render.frame,u=c.geometry,h=e.get(c,u);if(r.get(h)!==d)e.update(h),r.set(h,d);if(c.isInstancedMesh){if(c.hasEventListener("dispose",l)===!1)c.addEventListener("dispose",l);if(r.get(c)!==d){if(n.update(c.instanceMatrix,t.ARRAY_BUFFER),c.instanceColor!==null)n.update(c.instanceColor,t.ARRAY_BUFFER);r.set(c,d)}}if(c.isSkinnedMesh){let f=c.skeleton;if(r.get(f)!==d)f.update(),r.set(f,d)}return h}function o(){r=new WeakMap}function l(c){let d=c.target;if(d.removeEventListener("dispose",l),i.releaseStatesOfObject(d),n.remove(d.instanceMatrix),d.instanceColor!==null)n.remove(d.instanceColor)}return{update:a,dispose:o}}var Fp={[ca]:"LINEAR_TONE_MAPPING",[ha]:"REINHARD_TONE_MAPPING",[ua]:"CINEON_TONE_MAPPING",[da]:"ACES_FILMIC_TONE_MAPPING",[pa]:"AGX_TONE_MAPPING",[ma]:"NEUTRAL_TONE_MAPPING",[fa]:"CUSTOM_TONE_MAPPING"};function Op(t,e,n,i,s,r){let a=new Me(e,n,{type:t,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,d=new Fe;d.setAttribute("position",new me([-1,3,0,-1,-1,0,3,-1,0],3)),d.setAttribute("uv",new me([0,2,0,0,2,0],2));let u=new ys({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),h=new Oe(d,u),f=new $n(-1,1,1,-1,0,1),x=null,y=null,m=!1,g,S=null,A=[],w=!1,T=performance.now();this.setSize=function(b,p){if(a.setSize(b,p),o!==null)o.setSize(b,p);if(l!==null)l.setSize(b,p);for(let M=0;M<A.length;M++){let C=A[M];if(C.setSize)C.setSize(b,p)}},this.setEffects=function(b){A=b,w=A.length>0&&A[0].isRenderPass===!0;let{width:p,height:M}=a;if(A.length>0&&o===null)o=new Me(p,M,{type:Ze,depthBuffer:!1,stencilBuffer:!1}),l=new Me(p,M,{type:Ze,depthBuffer:!1,stencilBuffer:!1});let C=s===!0&&A.some((I)=>I.needsDepthTexture===!0);if(C!==(a.depthTexture!==null)){if(C===!0&&c===null){if(c=new pn(p,M),r===!0)c.format=zn,c.type=di}a.dispose(),a.depthTexture=C?c:null,a.resolveDepthBuffer=C,a.storeMultisampledDepthBuffer=C}for(let I=0;I<A.length;I++){let P=A[I];if(P.setSize)P.setSize(p,M);if(C&&P.needsDepthTexture===!0&&P.setDepthTexture)P.setDepthTexture(c)}},this.begin=function(b,p){if(m)return!1;if(b.toneMapping===Sn&&A.length===0)return!1;if(S=p,p!==null){let{width:M,height:C}=p;if(a.width!==M||a.height!==C)this.setSize(M,C)}if(w===!1)b.setRenderTarget(a);return g=b.toneMapping,b.toneMapping=Sn,!0},this.hasRenderPass=function(){return w},this.end=function(b){b.toneMapping=g,m=!0;let p=performance.now(),M=(p-T)/1000;T=p;let C=a,I=o;for(let P=0;P<A.length;P++){let G=A[P];if(G.enabled===!1)continue;if(G.render(b,I,C,M),G.needsSwap!==!1)C=I,I=I===o?l:o}if(x!==b.outputColorSpace||y!==b.toneMapping){if(x=b.outputColorSpace,y=b.toneMapping,u.defines={},Gt.getTransfer(x)===ne)u.defines.SRGB_TRANSFER="";let P=Fp[y];if(P)u.defines[P]="";u.needsUpdate=!0}u.uniforms.tDiffuse.value=C.texture,b.setRenderTarget(S),b.render(h,f),S=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){if(a.dispose(),o!==null)o.dispose();if(l!==null)l.dispose();if(c!==null)c.dispose();d.dispose(),u.dispose()}}var uh=new Ne,dh=new pn(1,1),fh=new yr(1),ph=new pr,mh=new co,gh=new vr,kc=[],Vc=[],Xc=new Float32Array(16),qc=new Float32Array(9),Yc=new Float32Array(4);function Qi(t,e,n){let i=t[0];if(i<=0||i>0)return t;let s=e*n,r=kc[s];if(r===void 0)r=new Float32Array(s),kc[s]=r;if(e!==0){i.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=n,t[a].toArray(r,o)}return r}function Se(t,e){if(t.length!==e.length)return!1;for(let n=0,i=t.length;n<i;n++)if(t[n]!==e[n])return!1;return!0}function be(t,e){for(let n=0,i=e.length;n<i;n++)t[n]=e[n]}function Cr(t,e){let n=Vc[e];if(n===void 0)n=new Int32Array(e),Vc[e]=n;for(let i=0;i!==e;++i)n[i]=t.allocateTextureUnit();return n}function Bp(t,e){let n=this.cache;if(n[0]===e)return;t.uniform1f(this.addr,e),n[0]=e}function zp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y)t.uniform2f(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y}else{if(Se(n,e))return;t.uniform2fv(this.addr,e),be(n,e)}}function Hp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)t.uniform3f(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z}else if(e.r!==void 0){if(n[0]!==e.r||n[1]!==e.g||n[2]!==e.b)t.uniform3f(this.addr,e.r,e.g,e.b),n[0]=e.r,n[1]=e.g,n[2]=e.b}else{if(Se(n,e))return;t.uniform3fv(this.addr,e),be(n,e)}}function Gp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)t.uniform4f(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w}else{if(Se(n,e))return;t.uniform4fv(this.addr,e),be(n,e)}}function Wp(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(Se(n,e))return;t.uniformMatrix2fv(this.addr,!1,e),be(n,e)}else{if(Se(n,i))return;Yc.set(i),t.uniformMatrix2fv(this.addr,!1,Yc),be(n,i)}}function kp(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(Se(n,e))return;t.uniformMatrix3fv(this.addr,!1,e),be(n,e)}else{if(Se(n,i))return;qc.set(i),t.uniformMatrix3fv(this.addr,!1,qc),be(n,i)}}function Vp(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(Se(n,e))return;t.uniformMatrix4fv(this.addr,!1,e),be(n,e)}else{if(Se(n,i))return;Xc.set(i),t.uniformMatrix4fv(this.addr,!1,Xc),be(n,i)}}function Xp(t,e){let n=this.cache;if(e=Number(e),n[0]===e)return;t.uniform1i(this.addr,e),n[0]=e}function qp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y)t.uniform2i(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y}else{if(Se(n,e))return;t.uniform2iv(this.addr,e),be(n,e)}}function Yp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)t.uniform3i(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z}else{if(Se(n,e))return;t.uniform3iv(this.addr,e),be(n,e)}}function Zp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)t.uniform4i(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w}else{if(Se(n,e))return;t.uniform4iv(this.addr,e),be(n,e)}}function Jp(t,e){let n=this.cache;if(n[0]===e)return;t.uniform1ui(this.addr,e),n[0]=e}function $p(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y)t.uniform2ui(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y}else{if(Se(n,e))return;t.uniform2uiv(this.addr,e),be(n,e)}}function Kp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)t.uniform3ui(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z}else{if(Se(n,e))return;t.uniform3uiv(this.addr,e),be(n,e)}}function Qp(t,e){let n=this.cache;if(e.x!==void 0){if(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)t.uniform4ui(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w}else{if(Se(n,e))return;t.uniform4uiv(this.addr,e),be(n,e)}}function Ir(t){if(t.version===0)t.compareFunction=io,t.needsUpdate=!0;return t}function jp(t,e,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)t.uniform1i(this.addr,s),i[0]=s;let r;if(this.type===t.SAMPLER_2D_SHADOW)r=Ir(dh);else r=uh;n.setTexture2D(e||r,s)}function tm(t,e,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)t.uniform1i(this.addr,s),i[0]=s;n.setTexture3D(e||mh,s)}function em(t,e,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)t.uniform1i(this.addr,s),i[0]=s;let r;if(this.type===t.SAMPLER_CUBE_SHADOW)r=Ir(fh);else r=gh;n.setTextureCube(e||r,s)}function nm(t,e,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)t.uniform1i(this.addr,s),i[0]=s;n.setTexture2DArray(e||ph,s)}function im(t){switch(t){case 5126:return Bp;case 35664:return zp;case 35665:return Hp;case 35666:return Gp;case 35674:return Wp;case 35675:return kp;case 35676:return Vp;case 5124:case 35670:return Xp;case 35667:case 35671:return qp;case 35668:case 35672:return Yp;case 35669:case 35673:return Zp;case 5125:return Jp;case 36294:return $p;case 36295:return Kp;case 36296:return Qp;case 35678:case 36198:case 36298:case 36306:case 35682:return jp;case 35679:case 36299:case 36307:return tm;case 35680:case 36300:case 36308:case 36293:return em;case 36289:case 36303:case 36311:case 36292:return nm}}function sm(t,e){t.uniform1fv(this.addr,e)}function rm(t,e){let n=Qi(e,this.size,2);t.uniform2fv(this.addr,n)}function am(t,e){let n=Qi(e,this.size,3);t.uniform3fv(this.addr,n)}function om(t,e){let n=Qi(e,this.size,4);t.uniform4fv(this.addr,n)}function lm(t,e){let n=Qi(e,this.size,4);t.uniformMatrix2fv(this.addr,!1,n)}function cm(t,e){let n=Qi(e,this.size,9);t.uniformMatrix3fv(this.addr,!1,n)}function hm(t,e){let n=Qi(e,this.size,16);t.uniformMatrix4fv(this.addr,!1,n)}function um(t,e){t.uniform1iv(this.addr,e)}function dm(t,e){t.uniform2iv(this.addr,e)}function fm(t,e){t.uniform3iv(this.addr,e)}function pm(t,e){t.uniform4iv(this.addr,e)}function mm(t,e){t.uniform1uiv(this.addr,e)}function gm(t,e){t.uniform2uiv(this.addr,e)}function xm(t,e){t.uniform3uiv(this.addr,e)}function _m(t,e){t.uniform4uiv(this.addr,e)}function vm(t,e,n){let i=this.cache,s=e.length,r=Cr(n,s);if(!Se(i,r))t.uniform1iv(this.addr,r),be(i,r);let a;if(this.type===t.SAMPLER_2D_SHADOW)a=Ir(dh);else a=uh;for(let o=0;o!==s;++o)n.setTexture2D(e[o]||a,r[o])}function ym(t,e,n){let i=this.cache,s=e.length,r=Cr(n,s);if(!Se(i,r))t.uniform1iv(this.addr,r),be(i,r);for(let a=0;a!==s;++a)n.setTexture3D(e[a]||mh,r[a])}function Mm(t,e,n){let i=this.cache,s=e.length,r=Cr(n,s);if(!Se(i,r))t.uniform1iv(this.addr,r),be(i,r);let a;if(this.type===t.SAMPLER_CUBE_SHADOW)a=Ir(fh);else a=gh;for(let o=0;o!==s;++o)n.setTextureCube(e[o]||a,r[o])}function Sm(t,e,n){let i=this.cache,s=e.length,r=Cr(n,s);if(!Se(i,r))t.uniform1iv(this.addr,r),be(i,r);for(let a=0;a!==s;++a)n.setTexture2DArray(e[a]||ph,r[a])}function bm(t){switch(t){case 5126:return sm;case 35664:return rm;case 35665:return am;case 35666:return om;case 35674:return lm;case 35675:return cm;case 35676:return hm;case 5124:case 35670:return um;case 35667:case 35671:return dm;case 35668:case 35672:return fm;case 35669:case 35673:return pm;case 5125:return mm;case 36294:return gm;case 36295:return xm;case 36296:return _m;case 35678:case 36198:case 36298:case 36306:case 35682:return vm;case 35679:case 36299:case 36307:return ym;case 35680:case 36300:case 36308:case 36293:return Mm;case 36289:case 36303:case 36311:case 36292:return Sm}}class xh{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=im(e.type)}}class _h{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=bm(e.type)}}class vh{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let i=this.seq;for(let s=0,r=i.length;s!==r;++s){let a=i[s];a.setValue(t,e[a.id],n)}}}var Io=/(\w+)(\])?(\[|\.)?/g;function Zc(t,e){t.seq.push(e),t.map[e.id]=e}function Em(t,e,n){let i=t.name,s=i.length;Io.lastIndex=0;while(!0){let r=Io.exec(i),a=Io.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l)o=o|0;if(c===void 0||c==="["&&a+2===s){Zc(n,c===void 0?new xh(o,t,e):new _h(o,t,e));break}else{let u=n.map[o];if(u===void 0)u=new vh(o),Zc(n,u);n=u}}}class Ts{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let a=t.getActiveUniform(e,r),o=t.getUniformLocation(e,a.name);Em(a,o,this)}let i=[],s=[];for(let r of this.seq)if(r.type===t.SAMPLER_2D_SHADOW||r.type===t.SAMPLER_CUBE_SHADOW||r.type===t.SAMPLER_2D_ARRAY_SHADOW)i.push(r);else s.push(r);if(i.length>0)this.seq=i.concat(s)}setValue(t,e,n,i){let s=this.map[e];if(s!==void 0)s.setValue(t,n,i)}setOptional(t,e,n){let i=e[n];if(i!==void 0)this.setValue(t,n,i)}static upload(t,e,n,i){for(let s=0,r=e.length;s!==r;++s){let a=e[s],o=n[a.id];if(o.needsUpdate!==!1)a.setValue(t,o.value,i)}}static seqWithValue(t,e){let n=[];for(let i=0,s=t.length;i!==s;++i){let r=t[i];if(r.id in e)n.push(r)}return n}}function Jc(t,e,n){let i=t.createShader(e);return t.shaderSource(i,n),t.compileShader(i),i}var Tm=37297,wm=0;function Am(t,e){let n=t.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,n.length);for(let a=s;a<r;a++){let o=a+1;i.push(`${o===e?">":" "} ${o}: ${n[a]}`)}return i.join(`
`)}var $c=new Dt;function Rm(t){Gt._getMatrix($c,Gt.workingColorSpace,t);let e=`mat3( ${$c.elements.map((n)=>n.toFixed(4))} )`;switch(Gt.getTransfer(t)){case to:return[e,"LinearTransferOETF"];case ne:return[e,"sRGBTransferOETF"];default:return Lt("WebGLProgram: Unsupported color space: ",t),[e,"LinearTransferOETF"]}}function Kc(t,e,n){let i=t.getShaderParameter(e,t.COMPILE_STATUS),r=(t.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return n.toUpperCase()+`

`+r+`

`+Am(t.getShaderSource(e),o)}else return r}function Cm(t,e){let n=Rm(e);return[`vec4 ${t}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Im={[ca]:"Linear",[ha]:"Reinhard",[ua]:"Cineon",[da]:"ACESFilmic",[pa]:"AgX",[ma]:"Neutral",[fa]:"Custom"};function Pm(t,e){let n=Im[e];if(n===void 0)return Lt("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+t+"( vec3 color ) { return LinearToneMapping( color ); }";return"vec3 "+t+"( vec3 color ) { return "+n+"ToneMapping( color ); }"}var Tr=new z;function Lm(){Gt.getLuminanceCoefficients(Tr);let t=Tr.x.toFixed(4),e=Tr.y.toFixed(4),n=Tr.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${t}, ${e}, ${n} );`,"\treturn dot( weights, rgb );","}"].join(`
`)}function Dm(t){return[t.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",t.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Es).join(`
`)}function Nm(t){let e=[];for(let n in t){let i=t[n];if(i===!1)continue;e.push("#define "+n+" "+i)}return e.join(`
`)}function Um(t,e){let n={},i=t.getProgramParameter(e,t.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=t.getActiveAttrib(e,s),a=r.name,o=1;if(r.type===t.FLOAT_MAT2)o=2;if(r.type===t.FLOAT_MAT3)o=3;if(r.type===t.FLOAT_MAT4)o=4;n[a]={type:r.type,location:t.getAttribLocation(e,a),locationSize:o}}return n}function Es(t){return t!==""}function Qc(t,e){let n=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return t.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function jc(t,e){return t.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var Fm=/^[ \t]*#include +<([\w\d./]+)>/gm;function Lo(t){return t.replace(Fm,Om)}function Om(t,e){let n=Ot[e];if(n===void 0)throw Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return Lo(n)}var Bm=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function th(t){return t.replace(Bm,zm)}function zm(t,e,n,i){let s="";for(let r=parseInt(e);r<parseInt(n);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function eh(t){let e=`precision ${t.precision} float;
	precision ${t.precision} int;
	precision ${t.precision} sampler2D;
	precision ${t.precision} samplerCube;
	precision ${t.precision} sampler3D;
	precision ${t.precision} sampler2DArray;
	precision ${t.precision} sampler2DShadow;
	precision ${t.precision} samplerCubeShadow;
	precision ${t.precision} sampler2DArrayShadow;
	precision ${t.precision} isampler2D;
	precision ${t.precision} isampler3D;
	precision ${t.precision} isamplerCube;
	precision ${t.precision} isampler2DArray;
	precision ${t.precision} usampler2D;
	precision ${t.precision} usampler3D;
	precision ${t.precision} usamplerCube;
	precision ${t.precision} usampler2DArray;
	`;if(t.precision==="highp")e+=`
#define HIGH_PRECISION`;else if(t.precision==="mediump")e+=`
#define MEDIUM_PRECISION`;else if(t.precision==="lowp")e+=`
#define LOW_PRECISION`;return e}var Hm={[ls]:"SHADOWMAP_TYPE_PCF",[ki]:"SHADOWMAP_TYPE_VSM"};function Gm(t){return Hm[t.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var Wm={[Jn]:"ENVMAP_MODE_REFRACTION"};function km(t){if(t.envMap===!1)return"ENVMAP_MODE_REFLECTION";return Wm[t.envMapMode]||"ENVMAP_MODE_REFLECTION"}var Vm={[hc]:"ENVMAP_BLENDING_MULTIPLY",[uc]:"ENVMAP_BLENDING_MIX",[dc]:"ENVMAP_BLENDING_ADD"};function Xm(t){if(t.envMap===!1)return"ENVMAP_BLENDING_NONE";return Vm[t.combine]||"ENVMAP_BLENDING_NONE"}function qm(t,e,n,i){let s=t.getContext(),{defines:r,vertexShader:a,fragmentShader:o}=n,l=Gm(n),c=n.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",d=km(n),u=Xm(n),h=Dm(n),f=Nm(r),x=s.createProgram(),y,m,g=n.glslVersion?"#version "+n.glslVersion+`
`:"";if(n.isRawShaderMaterial){if(y=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,f].filter(Es).join(`
`),y.length>0)y+=`
`;if(m=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,f].filter(Es).join(`
`),m.length>0)m+=`
`}else y=[eh(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,f,n.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",n.batching?"#define USE_BATCHING":"",n.batchingColor?"#define USE_BATCHING_COLOR":"",n.instancing?"#define USE_INSTANCING":"",n.instancingColor?"#define USE_INSTANCING_COLOR":"",n.instancingMorph?"#define USE_INSTANCING_MORPH":"",n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.map?"#define USE_MAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+d:"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.displacementMap?"#define USE_DISPLACEMENTMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.mapUv?"#define MAP_UV "+n.mapUv:"",n.alphaMapUv?"#define ALPHAMAP_UV "+n.alphaMapUv:"",n.lightMapUv?"#define LIGHTMAP_UV "+n.lightMapUv:"",n.aoMapUv?"#define AOMAP_UV "+n.aoMapUv:"",n.emissiveMapUv?"#define EMISSIVEMAP_UV "+n.emissiveMapUv:"",n.bumpMapUv?"#define BUMPMAP_UV "+n.bumpMapUv:"",n.normalMapUv?"#define NORMALMAP_UV "+n.normalMapUv:"",n.displacementMapUv?"#define DISPLACEMENTMAP_UV "+n.displacementMapUv:"",n.metalnessMapUv?"#define METALNESSMAP_UV "+n.metalnessMapUv:"",n.roughnessMapUv?"#define ROUGHNESSMAP_UV "+n.roughnessMapUv:"",n.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+n.anisotropyMapUv:"",n.clearcoatMapUv?"#define CLEARCOATMAP_UV "+n.clearcoatMapUv:"",n.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+n.clearcoatNormalMapUv:"",n.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+n.clearcoatRoughnessMapUv:"",n.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+n.diffuseRoughnessMapUv:"",n.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+n.iridescenceMapUv:"",n.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+n.iridescenceThicknessMapUv:"",n.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+n.sheenColorMapUv:"",n.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+n.sheenRoughnessMapUv:"",n.specularMapUv?"#define SPECULARMAP_UV "+n.specularMapUv:"",n.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+n.specularColorMapUv:"",n.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+n.specularIntensityMapUv:"",n.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+n.transmissionMapUv:"",n.thicknessMapUv?"#define THICKNESSMAP_UV "+n.thicknessMapUv:"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexNormals?"#define HAS_NORMAL":"",n.vertexColors?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.flatShading?"#define FLAT_SHADED":"",n.skinning?"#define USE_SKINNING":"",n.morphTargets?"#define USE_MORPHTARGETS":"",n.morphNormals&&n.flatShading===!1?"#define USE_MORPHNORMALS":"",n.morphColors?"#define USE_MORPHCOLORS":"",n.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+n.morphTextureStride:"",n.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+n.morphTargetsCount:"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+l:"",n.sizeAttenuation?"#define USE_SIZEATTENUATION":"",n.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",n.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","\tattribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","\tattribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","\tuniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","\tattribute vec2 uv1;","#endif","#ifdef USE_UV2","\tattribute vec2 uv2;","#endif","#ifdef USE_UV3","\tattribute vec2 uv3;","#endif","#ifdef USE_TANGENT","\tattribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","\tattribute vec4 color;","#elif defined( USE_COLOR )","\tattribute vec3 color;","#endif","#ifdef USE_SKINNING","\tattribute vec4 skinIndex;","\tattribute vec4 skinWeight;","#endif",`
`].filter(Es).join(`
`),m=[eh(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,f,n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",n.map?"#define USE_MAP":"",n.matcap?"#define USE_MATCAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+c:"",n.envMap?"#define "+d:"",n.envMap?"#define "+u:"",n.envMapPMREM?"#define ENVMAP_MAX_LOD "+n.envMapMaxLod+".0":"",n.envMapPMREM?"#define ENVMAP_SIZE "+n.envMapSize+".0":"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoat?"#define USE_CLEARCOAT":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",n.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",n.dispersion?"#define USE_DISPERSION":"",n.retroreflection?"#define USE_RETROREFLECTION":"",n.iridescence?"#define USE_IRIDESCENCE":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaTest?"#define USE_ALPHATEST":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.sheen?"#define USE_SHEEN":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors||n.instancingColor?"#define USE_COLOR":"",n.vertexAlphas||n.batchingColor?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.gradientMap?"#define USE_GRADIENTMAP":"",n.flatShading?"#define FLAT_SHADED":"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+l:"",n.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",n.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",n.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",n.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",n.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",n.toneMapping!==Sn?"#define TONE_MAPPING":"",n.toneMapping!==Sn?Ot.tonemapping_pars_fragment:"",n.toneMapping!==Sn?Pm("toneMapping",n.toneMapping):"",n.dithering?"#define DITHERING":"",n.opaque?"#define OPAQUE":"",Ot.colorspace_pars_fragment,Cm("linearToOutputTexel",n.outputColorSpace),Lm(),n.useDepthPacking?"#define DEPTH_PACKING "+n.depthPacking:"",`
`].filter(Es).join(`
`);if(a=Lo(a),a=Qc(a,n),a=jc(a,n),o=Lo(o),o=Qc(o,n),o=jc(o,n),a=th(a),o=th(o),n.isRawShaderMaterial!==!0)g=`#version 300 es
`,y=[h,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,m=["#define varying in",n.glslVersion===ps?"":"layout(location = 0) out highp vec4 pc_fragColor;",n.glslVersion===ps?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m;let S=g+y+a,A=g+m+o,w=Jc(s,s.VERTEX_SHADER,S),T=Jc(s,s.FRAGMENT_SHADER,A);if(s.attachShader(x,w),s.attachShader(x,T),n.index0AttributeName!==void 0)s.bindAttribLocation(x,0,n.index0AttributeName);else if(n.hasPositionAttribute===!0)s.bindAttribLocation(x,0,"position");s.linkProgram(x);function b(I){if(t.debug.checkShaderErrors){let P=s.getProgramInfoLog(x)||"",G=s.getShaderInfoLog(w)||"",N=s.getShaderInfoLog(T)||"",U=P.trim(),q=G.trim(),K=N.trim(),O=!0,tt=!0;if(s.getProgramParameter(x,s.LINK_STATUS)===!1)if(O=!1,typeof t.debug.onShaderError==="function")t.debug.onShaderError(s,x,w,T);else{let k=Kc(s,w,"vertex"),J=Kc(s,T,"fragment");Ct("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(x,s.VALIDATE_STATUS)+`

Material Name: `+I.name+`
Material Type: `+I.type+`

Program Info Log: `+U+`
`+k+`
`+J)}else if(U!=="")Lt("WebGLProgram: Program Info Log:",U);else if(q===""||K==="")tt=!1;if(tt)I.diagnostics={runnable:O,programLog:U,vertexShader:{log:q,prefix:y},fragmentShader:{log:K,prefix:m}}}s.deleteShader(w),s.deleteShader(T),p=new Ts(s,x),M=Um(s,x)}let p;this.getUniforms=function(){if(p===void 0)b(this);return p};let M;this.getAttributes=function(){if(M===void 0)b(this);return M};let C=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){if(C===!1)C=s.getProgramParameter(x,Tm);return C},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(x),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=wm++,this.cacheKey=e,this.usedTimes=1,this.program=x,this.vertexShader=w,this.fragmentShader=T,this}var Ym=0;class yh{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){let i=this._getShaderCacheForMaterial(t);if(i.has(e)===!1)i.add(e),e.usedTimes++;if(i.has(n)===!1)i.add(n),n.usedTimes++;return this}remove(t){let e=this.materialCache.get(t);for(let n of e)if(n.usedTimes--,n.usedTimes===0)this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);if(n===void 0)n=new Set,e.set(t,n);return n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);if(n===void 0)n=new Mh(t),e.set(t,n);return n}}class Mh{constructor(t){this.id=Ym++,this.code=t,this.usedTimes=0}}function Zm(t){return t===pi||t===hr||t===ur}function Jm(t,e,n,i,s,r){let a=new mr,o=new yh,l=new Set,c=[],d=new Map,u=i.logarithmicDepthBuffer,h={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(p){if(l.add(p),p===0)return"uv";return`uv${p}`}function x(p,M,C,I,P,G){let N=I.fog,U=P.geometry,q=p.isMeshStandardMaterial||p.isMeshLambertMaterial||p.isMeshPhongMaterial?I.environment:null,K=p.isMeshStandardMaterial||p.isMeshLambertMaterial&&!p.envMap||p.isMeshPhongMaterial&&!p.envMap,O=e.get(p.envMap||q,K),tt=h[p.type],k=i.precision;if(p.precision!==null){if(k=i.getMaxPrecision(p.precision),k!==p.precision)Lt("WebGLProgram.getParameters:",p.precision,"not supported, using",k,"instead.")}let J=U.morphAttributes.position||U.morphAttributes.normal||U.morphAttributes.color,_t=J!==void 0?J.length:0,gt=0;if(U.morphAttributes.position!==void 0)gt=1;if(U.morphAttributes.normal!==void 0)gt=2;if(U.morphAttributes.color!==void 0)gt=3;let Q,nt,vt,Tt;if(tt){let dt=wn[tt];Q=dt.vertexShader,nt=dt.fragmentShader}else{Q=p.vertexShader,nt=p.fragmentShader;let dt=o.getVertexShaderStage(p),Bt=o.getFragmentShaderStage(p);o.update(p,dt,Bt),vt=dt.id,Tt=Bt.id}let wt=t.getRenderTarget(),yt=t.state.buffers.depth.getReversed(),Yt=P.isInstancedMesh===!0,zt=P.isBatchedMesh===!0,Ut=!!p.map,ae=!!p.matcap,Zt=!!O,fe=Zt&&O.isPMREMTexture===!0,ge=!!p.aoMap,we=!!p.lightMap,nn=!!p.bumpMap&&p.wireframe===!1,pe=!!p.normalMap,Ae=!!p.displacementMap,ke=!!p.emissiveMap,He=!!p.metalnessMap,sn=!!p.roughnessMap,D=p.anisotropy>0,rn=p.clearcoat>0,te=p.diffuseRoughness>0,Ee=p.dispersion>0,ht=p.retroreflectivity>0,ie=p.iridescence>0,It=p.sheen>0,Nt=p.transmission>0,Ce=D&&!!p.anisotropyMap,E=rn&&!!p.clearcoatMap,_=rn&&!!p.clearcoatNormalMap,F=rn&&!!p.clearcoatRoughnessMap,et=te&&!!p.diffuseRoughnessMap,Z=ie&&!!p.iridescenceMap,st=ie&&!!p.iridescenceThicknessMap,ot=It&&!!p.sheenColorMap,V=It&&!!p.sheenRoughnessMap,Y=!!p.specularMap,at=!!p.specularColorMap,At=!!p.specularIntensityMap,R=Nt&&!!p.transmissionMap,X=Nt&&!!p.thicknessMap,j=!!p.gradientMap,it=!!p.alphaMap,ut=p.alphaTest>0,pt=!!p.alphaHash,xt=!!p.extensions,rt=Sn;if(p.toneMapped){if(wt===null||wt.isXRRenderTarget===!0)rt=t.toneMapping}let Ft=fe?O.isCompressedCubeTexture?O.image[0].mipmaps:O.mipmaps:null,Et={shaderID:tt,shaderType:p.type,shaderName:p.name,vertexShader:Q,fragmentShader:nt,defines:p.defines,customVertexShaderID:vt,customFragmentShaderID:Tt,isRawShaderMaterial:p.isRawShaderMaterial===!0,glslVersion:p.glslVersion,precision:k,batching:zt,batchingColor:zt&&P._colorsTexture!==null,instancing:Yt,instancingColor:Yt&&P.instanceColor!==null,instancingMorph:Yt&&P.morphTexture!==null,outputColorSpace:wt===null?t.outputColorSpace:wt.isXRRenderTarget===!0?wt.texture.colorSpace:Gt.workingColorSpace,alphaToCoverage:!!p.alphaToCoverage,map:Ut,matcap:ae,envMap:Zt,envMapMode:Zt&&O.mapping,envMapPMREM:fe,envMapMaxLod:fe?Ft.length-1:null,envMapSize:fe?Ft[0].width:null,aoMap:ge,lightMap:we,bumpMap:nn,normalMap:pe,displacementMap:Ae,emissiveMap:ke,normalMapObjectSpace:pe&&p.normalMapType===Sc,normalMapTangentSpace:pe&&p.normalMapType===ja,packedNormalMap:pe&&p.normalMapType===ja&&Zm(p.normalMap.format),metalnessMap:He,roughnessMap:sn,anisotropy:D,anisotropyMap:Ce,clearcoat:rn,clearcoatMap:E,clearcoatNormalMap:_,clearcoatRoughnessMap:F,diffuseRoughness:te,diffuseRoughnessMap:et,dispersion:Ee,retroreflection:ht,iridescence:ie,iridescenceMap:Z,iridescenceThicknessMap:st,sheen:It,sheenColorMap:ot,sheenRoughnessMap:V,specularMap:Y,specularColorMap:at,specularIntensityMap:At,transmission:Nt,transmissionMap:R,thicknessMap:X,gradientMap:j,opaque:p.transparent===!1&&p.blending===cs&&p.alphaToCoverage===!1,alphaMap:it,alphaTest:ut,alphaHash:pt,combine:p.combine,mapUv:Ut&&f(p.map.channel),aoMapUv:ge&&f(p.aoMap.channel),lightMapUv:we&&f(p.lightMap.channel),bumpMapUv:nn&&f(p.bumpMap.channel),normalMapUv:pe&&f(p.normalMap.channel),displacementMapUv:Ae&&f(p.displacementMap.channel),emissiveMapUv:ke&&f(p.emissiveMap.channel),metalnessMapUv:He&&f(p.metalnessMap.channel),roughnessMapUv:sn&&f(p.roughnessMap.channel),anisotropyMapUv:Ce&&f(p.anisotropyMap.channel),clearcoatMapUv:E&&f(p.clearcoatMap.channel),clearcoatNormalMapUv:_&&f(p.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:F&&f(p.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:et&&f(p.diffuseRoughnessMap.channel),iridescenceMapUv:Z&&f(p.iridescenceMap.channel),iridescenceThicknessMapUv:st&&f(p.iridescenceThicknessMap.channel),sheenColorMapUv:ot&&f(p.sheenColorMap.channel),sheenRoughnessMapUv:V&&f(p.sheenRoughnessMap.channel),specularMapUv:Y&&f(p.specularMap.channel),specularColorMapUv:at&&f(p.specularColorMap.channel),specularIntensityMapUv:At&&f(p.specularIntensityMap.channel),transmissionMapUv:R&&f(p.transmissionMap.channel),thicknessMapUv:X&&f(p.thicknessMap.channel),alphaMapUv:it&&f(p.alphaMap.channel),vertexTangents:!!U.attributes.tangent&&(pe||D),vertexNormals:!!U.attributes.normal,vertexColors:p.vertexColors,vertexAlphas:p.vertexColors===!0&&!!U.attributes.color&&U.attributes.color.itemSize===4,pointsUvs:P.isPoints===!0&&!!U.attributes.uv&&(Ut||it),fog:!!N,useFog:p.fog===!0,fogExp2:!!N&&N.isFogExp2,flatShading:p.wireframe===!1&&(p.flatShading===!0||U.attributes.normal===void 0&&pe===!1&&(p.isMeshLambertMaterial||p.isMeshPhongMaterial||p.isMeshStandardMaterial||p.isMeshPhysicalMaterial)),sizeAttenuation:p.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:yt,skinning:P.isSkinnedMesh===!0,hasPositionAttribute:U.attributes.position!==void 0,morphTargets:U.morphAttributes.position!==void 0,morphNormals:U.morphAttributes.normal!==void 0,morphColors:U.morphAttributes.color!==void 0,morphTargetsCount:_t,morphTextureStride:gt,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:G.filter((dt)=>dt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:p.dithering,shadowMapEnabled:t.shadowMap.enabled&&C.length>0,shadowMapType:t.shadowMap.type,toneMapping:rt,decodeVideoTexture:Ut&&p.map.isVideoTexture===!0&&Gt.getTransfer(p.map.colorSpace)===ne,decodeVideoTextureEmissive:ke&&p.emissiveMap.isVideoTexture===!0&&Gt.getTransfer(p.emissiveMap.colorSpace)===ne,premultipliedAlpha:p.premultipliedAlpha,doubleSided:p.side===qe,flipSided:p.side===We,useDepthPacking:p.depthPacking>=0,depthPacking:p.depthPacking||0,index0AttributeName:p.index0AttributeName,extensionClipCullDistance:xt&&p.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(xt&&p.extensions.multiDraw===!0||zt)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:p.customProgramCacheKey()};return Et.vertexUv1s=l.has(1),Et.vertexUv2s=l.has(2),Et.vertexUv3s=l.has(3),l.clear(),Et}function y(p){let M=[];if(p.shaderID)M.push(p.shaderID);else M.push(p.customVertexShaderID),M.push(p.customFragmentShaderID);if(p.defines!==void 0)for(let C in p.defines)M.push(C),M.push(p.defines[C]);if(p.isRawShaderMaterial===!1)m(M,p),g(M,p);return M.push(p.customProgramCacheKey),M.join()}function m(p,M){p.push(M.precision),p.push(M.outputColorSpace),p.push(M.envMapMode),p.push(M.envMapPMREM),p.push(M.envMapMaxLod),p.push(M.envMapSize),p.push(M.mapUv),p.push(M.alphaMapUv),p.push(M.lightMapUv),p.push(M.aoMapUv),p.push(M.bumpMapUv),p.push(M.normalMapUv),p.push(M.displacementMapUv),p.push(M.emissiveMapUv),p.push(M.metalnessMapUv),p.push(M.roughnessMapUv),p.push(M.anisotropyMapUv),p.push(M.clearcoatMapUv),p.push(M.clearcoatNormalMapUv),p.push(M.clearcoatRoughnessMapUv),p.push(M.diffuseRoughnessMapUv),p.push(M.iridescenceMapUv),p.push(M.iridescenceThicknessMapUv),p.push(M.sheenColorMapUv),p.push(M.sheenRoughnessMapUv),p.push(M.specularMapUv),p.push(M.specularColorMapUv),p.push(M.specularIntensityMapUv),p.push(M.transmissionMapUv),p.push(M.thicknessMapUv),p.push(M.combine),p.push(M.fogExp2),p.push(M.sizeAttenuation),p.push(M.morphTargetsCount),p.push(M.numSunLights),p.push(M.numDirLights),p.push(M.numPointLights),p.push(M.numSpotLights),p.push(M.numSpotLightMaps),p.push(M.numHemiLights),p.push(M.numRectAreaLights),p.push(M.numSunLightShadows),p.push(M.numDirLightShadows),p.push(M.numPointLightShadows),p.push(M.numSpotLightShadows),p.push(M.numSpotLightShadowsWithMaps),p.push(M.numLightProbeGrids),p.push(M.shadowMapType),p.push(M.toneMapping),p.push(M.numClippingPlanes),p.push(M.numClipIntersection),p.push(M.depthPacking)}function g(p,M){if(a.disableAll(),M.instancing)a.enable(0);if(M.instancingColor)a.enable(1);if(M.instancingMorph)a.enable(2);if(M.matcap)a.enable(3);if(M.envMap)a.enable(4);if(M.normalMapObjectSpace)a.enable(5);if(M.normalMapTangentSpace)a.enable(6);if(M.clearcoat)a.enable(7);if(M.iridescence)a.enable(8);if(M.alphaTest)a.enable(9);if(M.vertexColors)a.enable(10);if(M.vertexAlphas)a.enable(11);if(M.vertexUv1s)a.enable(12);if(M.vertexUv2s)a.enable(13);if(M.vertexUv3s)a.enable(14);if(M.vertexTangents)a.enable(15);if(M.anisotropy)a.enable(16);if(M.alphaHash)a.enable(17);if(M.batching)a.enable(18);if(M.dispersion)a.enable(19);if(M.retroreflection)a.enable(24);if(M.diffuseRoughness)a.enable(25);if(M.batchingColor)a.enable(20);if(M.gradientMap)a.enable(21);if(M.packedNormalMap)a.enable(22);if(M.vertexNormals)a.enable(23);if(p.push(a.mask),a.disableAll(),M.fog)a.enable(0);if(M.useFog)a.enable(1);if(M.flatShading)a.enable(2);if(M.logarithmicDepthBuffer)a.enable(3);if(M.reversedDepthBuffer)a.enable(4);if(M.skinning)a.enable(5);if(M.morphTargets)a.enable(6);if(M.morphNormals)a.enable(7);if(M.morphColors)a.enable(8);if(M.premultipliedAlpha)a.enable(9);if(M.shadowMapEnabled)a.enable(10);if(M.doubleSided)a.enable(11);if(M.flipSided)a.enable(12);if(M.useDepthPacking)a.enable(13);if(M.dithering)a.enable(14);if(M.transmission)a.enable(15);if(M.sheen)a.enable(16);if(M.opaque)a.enable(17);if(M.pointsUvs)a.enable(18);if(M.decodeVideoTexture)a.enable(19);if(M.decodeVideoTextureEmissive)a.enable(20);if(M.alphaToCoverage)a.enable(21);if(M.numLightProbeGrids>0)a.enable(22);if(M.hasPositionAttribute)a.enable(23);p.push(a.mask)}function S(p){let M=h[p.type],C;if(M){let I=wn[M];C=Nc.clone(I.uniforms)}else C=p.uniforms;return C}function A(p,M){let C=d.get(M);if(C!==void 0)++C.usedTimes;else C=new qm(t,M,p,s),c.push(C),d.set(M,C);return C}function w(p){if(--p.usedTimes===0){let M=c.indexOf(p);c[M]=c[c.length-1],c.pop(),d.delete(p.cacheKey),p.destroy()}}function T(p){o.remove(p)}function b(){o.dispose()}return{getParameters:x,getProgramCacheKey:y,getUniforms:S,acquireProgram:A,releaseProgram:w,releaseShaderCache:T,programs:c,dispose:b}}function $m(){let t=new WeakMap;function e(a){return t.has(a)}function n(a){let o=t.get(a);if(o===void 0)o={},t.set(a,o);return o}function i(a){t.delete(a)}function s(a,o,l){t.get(a)[o]=l}function r(){t=new WeakMap}return{has:e,get:n,remove:i,update:s,dispose:r}}function Km(t,e){if(t.groupOrder!==e.groupOrder)return t.groupOrder-e.groupOrder;else if(t.renderOrder!==e.renderOrder)return t.renderOrder-e.renderOrder;else if(t.material.id!==e.material.id)return t.material.id-e.material.id;else if(t.materialVariant!==e.materialVariant)return t.materialVariant-e.materialVariant;else if(t.z!==e.z)return t.z-e.z;else return t.id-e.id}function nh(t,e){if(t.groupOrder!==e.groupOrder)return t.groupOrder-e.groupOrder;else if(t.renderOrder!==e.renderOrder)return t.renderOrder-e.renderOrder;else if(t.z!==e.z)return e.z-t.z;else return t.id-e.id}function ih(){let t=[],e=0,n=[],i=[],s=[];function r(){e=0,n.length=0,i.length=0,s.length=0}function a(h){let f=0;if(h.isInstancedMesh)f+=2;if(h.isSkinnedMesh)f+=1;return f}function o(h,f,x,y,m,g){let S=t[e];if(S===void 0)S={id:h.id,object:h,geometry:f,material:x,materialVariant:a(h),groupOrder:y,renderOrder:h.renderOrder,z:m,group:g},t[e]=S;else S.id=h.id,S.object=h,S.geometry=f,S.material=x,S.materialVariant=a(h),S.groupOrder=y,S.renderOrder=h.renderOrder,S.z=m,S.group=g;return e++,S}function l(h,f,x,y,m,g,S){if(S.reversedDepth===!0)m=-m;let A=o(h,f,x,y,m,g);if(x.transmission>0)i.push(A);else if(x.transparent===!0)s.push(A);else n.push(A)}function c(h,f,x,y,m,g){let S=o(h,f,x,y,m,g);if(x.transmission>0)i.unshift(S);else if(x.transparent===!0)s.unshift(S);else n.unshift(S)}function d(h,f){if(n.length>1)n.sort(h||Km);if(i.length>1)i.sort(f||nh);if(s.length>1)s.sort(f||nh)}function u(){for(let h=e,f=t.length;h<f;h++){let x=t[h];if(x.id===null)break;x.id=null,x.object=null,x.geometry=null,x.material=null,x.group=null}}return{opaque:n,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:u,sort:d}}function Qm(){let t=new WeakMap;function e(i,s){let r=t.get(i),a;if(r===void 0)a=new ih,t.set(i,[a]);else if(s>=r.length)a=new ih,r.push(a);else a=r[s];return a}function n(){t=new WeakMap}return{get:e,dispose:n}}function jm(){let t={};return{get:function(e){if(t[e.id]!==void 0)return t[e.id];let n;switch(e.type){case"SunLight":case"DirectionalLight":n={direction:new z,color:new kt};break;case"SpotLight":n={position:new z,direction:new z,color:new kt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":n={position:new z,color:new kt,distance:0,decay:0};break;case"HemisphereLight":n={direction:new z,skyColor:new kt,groundColor:new kt};break;case"RectAreaLight":n={color:new kt,position:new z,halfWidth:new z,halfHeight:new z};break}return t[e.id]=n,n}}}function t0(){let t={};return{get:function(e){if(t[e.id]!==void 0)return t[e.id];let n;switch(e.type){case"SunLight":case"DirectionalLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Wt};break;case"SpotLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Wt};break;case"PointLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Wt,shadowCameraNear:1,shadowCameraFar:1000};break}return t[e.id]=n,n}}}var e0=0;function n0(t,e){return(e.castShadow?2:0)-(t.castShadow?2:0)+(e.map?1:0)-(t.map?1:0)}function i0(t){let e=new jm,n=t0(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new z,r=new Qt,a=new Qt;function o(c){let d=0,u=0,h=0,f=0,x=0,y=0,m=0,g=0,S=0,A=0,w=0,T=0,b=0,p=0,M=0,C=0;c.sort(n0);for(let P=0,G=c.length;P<G;P++){let N=c[P],{color:U,intensity:q,distance:K}=N,O=null;if(N.shadow&&N.shadow.map)if(N.shadow.map.texture.format===pi)O=N.shadow.map.texture;else O=N.shadow.map.depthTexture||N.shadow.map.texture;if(N.isAmbientLight)d+=U.r*q,u+=U.g*q,h+=U.b*q;else if(N.isSunLight){let tt=e.get(N);if(tt.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let k=N.shadow,J=n.get(N);J.shadowIntensity=k.intensity,J.shadowBias=k.bias,J.shadowNormalBias=k.normalBias,J.shadowRadius=k.radius,J.shadowMapSize.copy(k.mapSize).multiply(k.getFrameExtents()),i.sunShadow[x]=J,i.sunShadowMap[x]=O;let _t=k.getViewportCount();for(let gt=0;gt<_t;gt++)i.sunShadowMatrix[y+gt]=k.getMatrix(gt),i.sunShadowCascade[y+gt]=k._cascadeData[gt];y+=_t,x++}i.sun[f]=tt,f++}else if(N.isDirectionalLight){let tt=e.get(N);if(tt.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let k=N.shadow,J=n.get(N);J.shadowIntensity=k.intensity,J.shadowBias=k.bias,J.shadowNormalBias=k.normalBias,J.shadowRadius=k.radius,J.shadowMapSize=k.mapSize,i.directionalShadow[m]=J,i.directionalShadowMap[m]=O,i.directionalShadowMatrix[m]=N.shadow.matrix,T++}i.directional[m]=tt,m++}else if(N.isSpotLight){let tt=e.get(N);tt.position.setFromMatrixPosition(N.matrixWorld),tt.color.copy(U).multiplyScalar(q),tt.distance=K,tt.coneCos=Math.cos(N.angle),tt.penumbraCos=Math.cos(N.angle*(1-N.penumbra)),tt.decay=N.decay,i.spot[S]=tt;let k=N.shadow;if(N.map){if(i.spotLightMap[M]=N.map,M++,k.updateMatrices(N),N.castShadow)C++}if(i.spotLightMatrix[S]=k.matrix,N.castShadow){let J=n.get(N);J.shadowIntensity=k.intensity,J.shadowBias=k.bias,J.shadowNormalBias=k.normalBias,J.shadowRadius=k.radius,J.shadowMapSize=k.mapSize,i.spotShadow[S]=J,i.spotShadowMap[S]=O,p++}S++}else if(N.isRectAreaLight){let tt=e.get(N);tt.color.copy(U).multiplyScalar(q),tt.halfWidth.set(N.width*0.5,0,0),tt.halfHeight.set(0,N.height*0.5,0),i.rectArea[A]=tt,A++}else if(N.isPointLight){let tt=e.get(N);if(tt.color.copy(N.color).multiplyScalar(N.intensity),tt.distance=N.distance,tt.decay=N.decay,N.castShadow){let k=N.shadow,J=n.get(N);J.shadowIntensity=k.intensity,J.shadowBias=k.bias,J.shadowNormalBias=k.normalBias,J.shadowRadius=k.radius,J.shadowMapSize=k.mapSize,J.shadowCameraNear=k.camera.near,J.shadowCameraFar=k.camera.far,i.pointShadow[g]=J,i.pointShadowMap[g]=O,i.pointShadowMatrix[g]=N.shadow.matrix,b++}i.point[g]=tt,g++}else if(N.isHemisphereLight){let tt=e.get(N);tt.skyColor.copy(N.color).multiplyScalar(q),tt.groundColor.copy(N.groundColor).multiplyScalar(q),i.hemi[w]=tt,w++}}if(A>0)if(t.has("OES_texture_float_linear")===!0)i.rectAreaLTC1=ft.LTC_FLOAT_1,i.rectAreaLTC2=ft.LTC_FLOAT_2;else i.rectAreaLTC1=ft.LTC_HALF_1,i.rectAreaLTC2=ft.LTC_HALF_2;i.ambient[0]=d,i.ambient[1]=u,i.ambient[2]=h;let I=i.hash;if(I.sunLength!==f||I.directionalLength!==m||I.pointLength!==g||I.spotLength!==S||I.rectAreaLength!==A||I.hemiLength!==w||I.numSunShadows!==x||I.numDirectionalShadows!==T||I.numPointShadows!==b||I.numSpotShadows!==p||I.numSpotMaps!==M)i.sun.length=f,i.directional.length=m,i.spot.length=S,i.rectArea.length=A,i.point.length=g,i.hemi.length=w,i.sunShadow.length=x,i.sunShadowMap.length=x,i.sunShadowMatrix.length=y,i.sunShadowCascade.length=y,i.directionalShadow.length=T,i.directionalShadowMap.length=T,i.directionalShadowMatrix.length=T,i.pointShadow.length=b,i.pointShadowMap.length=b,i.pointShadowMatrix.length=b,i.spotShadow.length=p,i.spotShadowMap.length=p,i.spotLightMatrix.length=p+M-C,i.spotLightMap.length=M,i.numSpotLightShadowsWithMaps=C,I.sunLength=f,I.directionalLength=m,I.pointLength=g,I.spotLength=S,I.rectAreaLength=A,I.hemiLength=w,I.numSunShadows=x,I.numDirectionalShadows=T,I.numPointShadows=b,I.numSpotShadows=p,I.numSpotMaps=M,i.version=e0++}function l(c,d){let u=0,h=0,f=0,x=0,y=0,m=0,g=d.matrixWorldInverse;for(let S=0,A=c.length;S<A;S++){let w=c[S];if(w.isSunLight){let T=i.sun[u];T.direction.setFromMatrixPosition(w.matrixWorld),T.direction.transformDirection(g),u++}else if(w.isDirectionalLight){let T=i.directional[h];T.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),h++}else if(w.isSpotLight){let T=i.spot[x];T.position.setFromMatrixPosition(w.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),x++}else if(w.isRectAreaLight){let T=i.rectArea[y];T.position.setFromMatrixPosition(w.matrixWorld),T.position.applyMatrix4(g),a.identity(),r.copy(w.matrixWorld),r.premultiply(g),a.extractRotation(r),T.halfWidth.set(w.width*0.5,0,0),T.halfHeight.set(0,w.height*0.5,0),T.halfWidth.applyMatrix4(a),T.halfHeight.applyMatrix4(a),y++}else if(w.isPointLight){let T=i.point[f];T.position.setFromMatrixPosition(w.matrixWorld),T.position.applyMatrix4(g),f++}else if(w.isHemisphereLight){let T=i.hemi[m];T.direction.setFromMatrixPosition(w.matrixWorld),T.direction.transformDirection(g),m++}}}return{setup:o,setupView:l,state:i}}function sh(t){let e=new i0(t),n=[],i=[],s=[];function r(u){d.camera=u,n.length=0,i.length=0,s.length=0}function a(u){if(u.isLightProbeGrid)s.push(u);else n.push(u)}function o(u){i.push(u)}function l(){e.setup(n),s.sort((u,h)=>u.priority-h.priority||u.id-h.id)}function c(u){e.setupView(n,u)}let d={lightsArray:n,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:d,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function s0(t){let e=new WeakMap;function n(s,r=0){let a=e.get(s),o;if(a===void 0)o=new sh(t),e.set(s,[o]);else if(r>=a.length)o=new sh(t),a.push(o);else o=a[r];return o}function i(){e=new WeakMap}return{get:n,dispose:i}}var r0=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,a0=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,o0=[new z(1,0,0),new z(-1,0,0),new z(0,1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1)],l0=[new z(0,-1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1),new z(0,-1,0),new z(0,-1,0)],rh=new Qt,bs=new z,Po=new z;function c0(t,e,n){let i=new Wi,s=new Wt,r=new Wt,a=new $t,o=new po,l=new mo,c={},d=n.maxTextureSize,u={[Vi]:We,[We]:Vi,[qe]:qe},h=new Gn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Wt},radius:{value:4}},vertexShader:r0,fragmentShader:a0}),f=h.clone();f.defines.HORIZONTAL_PASS=1;let x=new Fe;x.setAttribute("position",new un(new Float32Array([-1,-1,0.5,3,-1,0.5,-1,3,0.5]),3));let y=new Oe(x,h),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ls;let g=this.type;this.render=function(b,p,M){if(m.enabled===!1)return;if(m.autoUpdate===!1&&m.needsUpdate===!1)return;if(b.length===0)return;if(this.type===Fl)Lt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ls;let C=t.getRenderTarget(),I=t.getActiveCubeFace(),P=t.getActiveMipmapLevel(),G=t.state;if(G.setBlending(hi),G.buffers.depth.getReversed()===!0)G.buffers.color.setClear(0,0,0,0);else G.buffers.color.setClear(1,1,1,1);G.buffers.depth.setTest(!0),G.setScissorTest(!1);let N=g!==this.type;if(N)p.traverse(function(U){if(U.material)if(Array.isArray(U.material))U.material.forEach((q)=>q.needsUpdate=!0);else U.material.needsUpdate=!0});for(let U=0,q=b.length;U<q;U++){let K=b[U],O=K.shadow;if(O===void 0){Lt("WebGLShadowMap:",K,"has no shadow.");continue}if(O.autoUpdate===!1&&O.needsUpdate===!1)continue;s.copy(O.mapSize);let tt=O.getFrameExtents();if(s.multiply(tt),r.copy(O.mapSize),s.x>d||s.y>d){if(s.x>d)r.x=Math.floor(d/tt.x),s.x=r.x*tt.x,O.mapSize.x=r.x;if(s.y>d)r.y=Math.floor(d/tt.y),s.y=r.y*tt.y,O.mapSize.y=r.y}let k=t.state.buffers.depth.getReversed();if(O.camera._reversedDepth=k,O.map===null||N===!0){if(O.map!==null){if(O.map.depthTexture!==null)O.map.depthTexture.dispose(),O.map.depthTexture=null;O.map.dispose()}if(this.type===ki){if(K.isPointLight){Lt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}O.map=new Me(s.x,s.y,{format:pi,type:Ze,minFilter:ye,magFilter:ye,generateMipmaps:!1}),O.map.texture.name=K.name+".shadowMap",O.map.depthTexture=new pn(s.x,s.y,bn),O.map.depthTexture.name=K.name+".shadowMapDepth",O.map.depthTexture.format=fi,O.map.depthTexture.compareFunction=null,O.map.depthTexture.minFilter=Ue,O.map.depthTexture.magFilter=Ue}else{if(K.isPointLight)O.map=new Rr(s.x),O.map.depthTexture=new yr(s.x,dn);else O.map=new Me(s.x,s.y),O.map.depthTexture=new pn(s.x,s.y,dn);if(O.map.depthTexture.name=K.name+".shadowMap",O.map.depthTexture.format=fi,this.type===ls)O.map.depthTexture.compareFunction=k?no:eo,O.map.depthTexture.minFilter=ye,O.map.depthTexture.magFilter=ye;else O.map.depthTexture.compareFunction=null,O.map.depthTexture.minFilter=Ue,O.map.depthTexture.magFilter=Ue}O.camera.updateProjectionMatrix()}if(O.map.isWebGLCubeRenderTarget!==!0&&(O.map.width!==s.x||O.map.height!==s.y))O.map.setSize(s.x,s.y);let J=O.map.isWebGLCubeRenderTarget?6:O.getViewportCount();if(K.isPointLight!==!0)O.updateMatrices(K,M);let _t=(O.camera.layers.mask&4294967294)!==0?O.camera.layers:M.layers;for(let gt=0;gt<J;gt++){let Q=O.getCamera(gt);if(K.isPointLight){let{camera:nt,matrix:vt}=O,Tt=K.distance||nt.far;if(Tt!==nt.far)nt.far=Tt,nt.updateProjectionMatrix();bs.setFromMatrixPosition(K.matrixWorld),nt.position.copy(bs),Po.copy(nt.position),Po.add(o0[gt]),nt.up.copy(l0[gt]),nt.lookAt(Po),nt.updateMatrixWorld(),vt.makeTranslation(-bs.x,-bs.y,-bs.z),rh.multiplyMatrices(nt.projectionMatrix,nt.matrixWorldInverse),O._frustum.setFromProjectionMatrix(rh,nt.coordinateSystem,nt.reversedDepth)}if(O.map.isWebGLCubeRenderTarget)t.setRenderTarget(O.map,gt),t.clear();else{if(gt===0)t.setRenderTarget(O.map),t.clear();let nt=O.getViewport(gt);a.set(r.x*nt.x,r.y*nt.y,r.x*nt.z,r.y*nt.w),G.viewport(a)}i=O.getFrustum(gt),w(p,M,Q,K,_t,this.type)}if(O.isPointLightShadow!==!0&&this.type===ki)S(O,M);O.needsUpdate=!1}g=this.type,m.needsUpdate=!1,t.setRenderTarget(C,I,P)};function S(b,p){let M=e.update(y);if(h.defines.VSM_SAMPLES!==b.blurSamples)h.defines.VSM_SAMPLES=b.blurSamples,f.defines.VSM_SAMPLES=b.blurSamples,h.needsUpdate=!0,f.needsUpdate=!0;if(b.mapPass===null)b.mapPass=new Me(s.x,s.y,{format:pi,type:Ze});else if(b.mapPass.width!==b.map.width||b.mapPass.height!==b.map.height)b.mapPass.setSize(b.map.width,b.map.height);h.uniforms.shadow_pass.value=b.map.depthTexture,h.uniforms.resolution.value.set(b.map.width,b.map.height),h.uniforms.radius.value=b.radius,t.setRenderTarget(b.mapPass),t.clear(),t.renderBufferDirect(p,null,M,h,y,null),f.uniforms.shadow_pass.value=b.mapPass.texture,f.uniforms.resolution.value.set(b.map.width,b.map.height),f.uniforms.radius.value=b.radius,t.setRenderTarget(b.map),t.clear(),t.renderBufferDirect(p,null,M,f,y,null)}function A(b,p,M,C){let I=null,P=M.isPointLight===!0?b.customDistanceMaterial:b.customDepthMaterial;if(P!==void 0)I=P;else if(I=M.isPointLight===!0?l:o,t.localClippingEnabled&&p.clipShadows===!0&&Array.isArray(p.clippingPlanes)&&p.clippingPlanes.length!==0||p.displacementMap&&p.displacementScale!==0||p.alphaMap&&p.alphaTest>0||p.map&&p.alphaTest>0||p.alphaToCoverage===!0){let G=I.uuid,N=p.uuid,U=c[G];if(U===void 0)U={},c[G]=U;let q=U[N];if(q===void 0)q=I.clone(),U[N]=q,p.addEventListener("dispose",T);I=q}if(I.visible=p.visible,I.wireframe=p.wireframe,C===ki)I.side=p.shadowSide!==null?p.shadowSide:p.side;else I.side=p.shadowSide!==null?p.shadowSide:u[p.side];if(I.alphaMap=p.alphaMap,I.alphaTest=p.alphaToCoverage===!0?0.5:p.alphaTest,I.map=p.map,I.clipShadows=p.clipShadows,I.clippingPlanes=p.clippingPlanes,I.clipIntersection=p.clipIntersection,I.displacementMap=p.displacementMap,I.displacementScale=p.displacementScale,I.displacementBias=p.displacementBias,I.wireframeLinewidth=p.wireframeLinewidth,I.linewidth=p.linewidth,M.isPointLight===!0&&I.isMeshDistanceMaterial===!0){let G=t.properties.get(I);G.light=M}return I}function w(b,p,M,C,I,P){if(b.visible===!1)return;if(b.layers.test(I)&&(b.isMesh||b.isLine||b.isPoints)){if((b.castShadow||b.receiveShadow&&P===ki)&&(!b.frustumCulled||b.intersectsFrustum(i))){b.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,b.matrixWorld);let U=e.update(b),q=b.material;if(Array.isArray(q)){let K=U.groups;for(let O=0,tt=K.length;O<tt;O++){let k=K[O],J=q[k.materialIndex];if(J&&J.visible){let _t=A(b,J,C,P);b.onBeforeShadow(t,b,p,M,U,_t,k),t.renderBufferDirect(M,null,U,_t,b,k),b.onAfterShadow(t,b,p,M,U,_t,k)}}}else if(q.visible){let K=A(b,q,C,P);b.onBeforeShadow(t,b,p,M,U,K,null),t.renderBufferDirect(M,null,U,K,b,null),b.onAfterShadow(t,b,p,M,U,K,null)}}}let N=b.children;for(let U=0,q=N.length;U<q;U++)w(N[U],p,M,C,I,P)}function T(b){b.target.removeEventListener("dispose",T);for(let M in c){let C=c[M],I=b.target.uuid;if(I in C)C[I].dispose(),delete C[I]}}}function h0(t,e){function n(){let R=!1,X=new $t,j=null,it=new $t(0,0,0,0);return{setMask:function(ut){if(j!==ut&&!R)t.colorMask(ut,ut,ut,ut),j=ut},setLocked:function(ut){R=ut},setClear:function(ut,pt,xt,rt,Ft){if(Ft===!0)ut*=rt,pt*=rt,xt*=rt;if(X.set(ut,pt,xt,rt),it.equals(X)===!1)t.clearColor(ut,pt,xt,rt),it.copy(X)},reset:function(){R=!1,j=null,it.set(-1,0,0,0)}}}function i(){let R=!1,X=!1,j=null,it=null,ut=null;return{setReversed:function(pt){if(X!==pt){let xt=e.get("EXT_clip_control");if(pt)xt.clipControlEXT(xt.LOWER_LEFT_EXT,xt.ZERO_TO_ONE_EXT);else xt.clipControlEXT(xt.LOWER_LEFT_EXT,xt.NEGATIVE_ONE_TO_ONE_EXT);X=pt;let rt=ut;ut=null,this.setClear(rt)}},getReversed:function(){return X},setTest:function(pt){if(pt)yt(t.DEPTH_TEST);else Yt(t.DEPTH_TEST)},setMask:function(pt){if(j!==pt&&!R)t.depthMask(pt),j=pt},setFunc:function(pt){if(X)pt=Lc[pt];if(it!==pt){switch(pt){case ic:t.depthFunc(t.NEVER);break;case sc:t.depthFunc(t.ALWAYS);break;case rc:t.depthFunc(t.LESS);break;case la:t.depthFunc(t.LEQUAL);break;case ac:t.depthFunc(t.EQUAL);break;case oc:t.depthFunc(t.GEQUAL);break;case lc:t.depthFunc(t.GREATER);break;case cc:t.depthFunc(t.NOTEQUAL);break;default:t.depthFunc(t.LEQUAL)}it=pt}},setLocked:function(pt){R=pt},setClear:function(pt){if(ut!==pt){if(ut=pt,X)pt=1-pt;t.clearDepth(pt)}},reset:function(){R=!1,j=null,it=null,ut=null,X=!1}}}function s(){let R=!1,X=null,j=null,it=null,ut=null,pt=null,xt=null,rt=null,Ft=null;return{setTest:function(Et){if(!R)if(Et)yt(t.STENCIL_TEST);else Yt(t.STENCIL_TEST)},setMask:function(Et){if(X!==Et&&!R)t.stencilMask(Et),X=Et},setFunc:function(Et,dt,Bt){if(j!==Et||it!==dt||ut!==Bt)t.stencilFunc(Et,dt,Bt),j=Et,it=dt,ut=Bt},setOp:function(Et,dt,Bt){if(pt!==Et||xt!==dt||rt!==Bt)t.stencilOp(Et,dt,Bt),pt=Et,xt=dt,rt=Bt},setLocked:function(Et){R=Et},setClear:function(Et){if(Ft!==Et)t.clearStencil(Et),Ft=Et},reset:function(){R=!1,X=null,j=null,it=null,ut=null,pt=null,xt=null,rt=null,Ft=null}}}let r=new n,a=new i,o=new s,l={},c=new WeakMap,d={},u={},h={},f=new WeakMap,x=[],y=null,m=!1,g=null,S=null,A=null,w=null,T=null,b=null,p=null,M=new kt(0,0,0),C=0,I=!1,P=null,G=null,N=null,U=null,q=null,K=t.getParameter(t.MAX_COMBINED_TEXTURE_IMAGE_UNITS),O=!1,tt=0,k=t.getParameter(t.VERSION);if(k.indexOf("WebGL")!==-1)tt=parseFloat(/^WebGL (\d)/.exec(k)[1]),O=tt>=1;else if(k.indexOf("OpenGL ES")!==-1)tt=parseFloat(/^OpenGL ES (\d)/.exec(k)[1]),O=tt>=2;let J=null,_t={},gt=t.getParameter(t.SCISSOR_BOX),Q=t.getParameter(t.VIEWPORT),nt=new $t().fromArray(gt),vt=new $t().fromArray(Q);function Tt(R,X,j,it){let ut=new Uint8Array(4),pt=t.createTexture();t.bindTexture(R,pt),t.texParameteri(R,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(R,t.TEXTURE_MAG_FILTER,t.NEAREST);for(let xt=0;xt<j;xt++)if(R===t.TEXTURE_3D||R===t.TEXTURE_2D_ARRAY)t.texImage3D(X,0,t.RGBA,1,1,it,0,t.RGBA,t.UNSIGNED_BYTE,ut);else t.texImage2D(X+xt,0,t.RGBA,1,1,0,t.RGBA,t.UNSIGNED_BYTE,ut);return pt}let wt={};wt[t.TEXTURE_2D]=Tt(t.TEXTURE_2D,t.TEXTURE_2D,1),wt[t.TEXTURE_CUBE_MAP]=Tt(t.TEXTURE_CUBE_MAP,t.TEXTURE_CUBE_MAP_POSITIVE_X,6),wt[t.TEXTURE_2D_ARRAY]=Tt(t.TEXTURE_2D_ARRAY,t.TEXTURE_2D_ARRAY,1,1),wt[t.TEXTURE_3D]=Tt(t.TEXTURE_3D,t.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),yt(t.DEPTH_TEST),a.setFunc(la),pe(!1),Ae(sa),yt(t.CULL_FACE),we(hi);function yt(R){if(d[R]!==!0)t.enable(R),d[R]=!0}function Yt(R){if(d[R]!==!1)t.disable(R),d[R]=!1}function zt(R,X){if(R===t.FRAMEBUFFER){if(h[t.DRAW_FRAMEBUFFER]===X&&h[t.READ_FRAMEBUFFER]===X)return!1;return t.bindFramebuffer(t.FRAMEBUFFER,X),h[t.DRAW_FRAMEBUFFER]=X,h[t.READ_FRAMEBUFFER]=X,!0}if(h[R]===X)return!1;return t.bindFramebuffer(R,X),h[R]=X,!0}function Ut(R){if(R===t.FRAMEBUFFER)R=t.DRAW_FRAMEBUFFER;return h[R]||null}function ae(R,X){let j=x,it=!1;if(R){if(j=f.get(X),j===void 0)j=[],f.set(X,j);let ut=R.textures;if(j.length!==ut.length||j[0]!==t.COLOR_ATTACHMENT0){for(let pt=0,xt=ut.length;pt<xt;pt++)j[pt]=t.COLOR_ATTACHMENT0+pt;j.length=ut.length,it=!0}}else if(j[0]!==t.BACK)j[0]=t.BACK,it=!0;if(it)t.drawBuffers(j)}function Zt(R){if(y!==R)return t.useProgram(R),y=R,!0;return!1}let fe={[Xi]:t.FUNC_ADD,[Bl]:t.FUNC_SUBTRACT,[zl]:t.FUNC_REVERSE_SUBTRACT};fe[Hl]=t.MIN,fe[Gl]=t.MAX;let ge={[Wl]:t.ZERO,[kl]:t.ONE,[Vl]:t.SRC_COLOR,[ql]:t.SRC_ALPHA,[Ql]:t.SRC_ALPHA_SATURATE,[$l]:t.DST_COLOR,[Zl]:t.DST_ALPHA,[Xl]:t.ONE_MINUS_SRC_COLOR,[Yl]:t.ONE_MINUS_SRC_ALPHA,[Kl]:t.ONE_MINUS_DST_COLOR,[Jl]:t.ONE_MINUS_DST_ALPHA,[jl]:t.CONSTANT_COLOR,[tc]:t.ONE_MINUS_CONSTANT_COLOR,[ec]:t.CONSTANT_ALPHA,[nc]:t.ONE_MINUS_CONSTANT_ALPHA};function we(R,X,j,it,ut,pt,xt,rt,Ft,Et){if(R===hi){if(m===!0)Yt(t.BLEND),m=!1;return}if(m===!1)yt(t.BLEND),m=!0;if(R!==Ol){if(R!==g||Et!==I){if(S!==Xi||T!==Xi)t.blendEquation(t.FUNC_ADD),S=Xi,T=Xi;if(Et)switch(R){case cs:t.blendFuncSeparate(t.ONE,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA);break;case ra:t.blendFunc(t.ONE,t.ONE);break;case aa:t.blendFuncSeparate(t.ZERO,t.ONE_MINUS_SRC_COLOR,t.ZERO,t.ONE);break;case oa:t.blendFuncSeparate(t.DST_COLOR,t.ONE_MINUS_SRC_ALPHA,t.ZERO,t.ONE);break;default:Ct("WebGLState: Invalid blending: ",R);break}else switch(R){case cs:t.blendFuncSeparate(t.SRC_ALPHA,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA);break;case ra:t.blendFuncSeparate(t.SRC_ALPHA,t.ONE,t.ONE,t.ONE);break;case aa:Ct("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case oa:Ct("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ct("WebGLState: Invalid blending: ",R);break}A=null,w=null,b=null,p=null,M.set(0,0,0),C=0,g=R,I=Et}return}if(ut=ut||X,pt=pt||j,xt=xt||it,X!==S||ut!==T)t.blendEquationSeparate(fe[X],fe[ut]),S=X,T=ut;if(j!==A||it!==w||pt!==b||xt!==p)t.blendFuncSeparate(ge[j],ge[it],ge[pt],ge[xt]),A=j,w=it,b=pt,p=xt;if(rt.equals(M)===!1||Ft!==C)t.blendColor(rt.r,rt.g,rt.b,Ft),M.copy(rt),C=Ft;g=R,I=!1}function nn(R,X){R.side===qe?Yt(t.CULL_FACE):yt(t.CULL_FACE);let j=R.side===We;if(X)j=!j;pe(j),R.blending===cs&&R.transparent===!1?we(hi):we(R.blending,R.blendEquation,R.blendSrc,R.blendDst,R.blendEquationAlpha,R.blendSrcAlpha,R.blendDstAlpha,R.blendColor,R.blendAlpha,R.premultipliedAlpha),a.setFunc(R.depthFunc),a.setTest(R.depthTest),a.setMask(R.depthWrite),r.setMask(R.colorWrite);let it=R.stencilWrite;if(o.setTest(it),it)o.setMask(R.stencilWriteMask),o.setFunc(R.stencilFunc,R.stencilRef,R.stencilFuncMask),o.setOp(R.stencilFail,R.stencilZFail,R.stencilZPass);He(R.polygonOffset,R.polygonOffsetFactor,R.polygonOffsetUnits),R.alphaToCoverage===!0?yt(t.SAMPLE_ALPHA_TO_COVERAGE):Yt(t.SAMPLE_ALPHA_TO_COVERAGE)}function pe(R){if(P!==R){if(R)t.frontFace(t.CW);else t.frontFace(t.CCW);P=R}}function Ae(R){if(R!==Nl){if(yt(t.CULL_FACE),R!==G)if(R===sa)t.cullFace(t.BACK);else if(R===Ul)t.cullFace(t.FRONT);else t.cullFace(t.FRONT_AND_BACK)}else Yt(t.CULL_FACE);G=R}function ke(R){if(R!==N){if(O)t.lineWidth(R);N=R}}function He(R,X,j){if(R){if(yt(t.POLYGON_OFFSET_FILL),U!==X||q!==j){if(U=X,q=j,a.getReversed())X=-X,j=-j;t.polygonOffset(X,j)}}else Yt(t.POLYGON_OFFSET_FILL)}function sn(R){if(R)yt(t.SCISSOR_TEST);else Yt(t.SCISSOR_TEST)}function D(R){if(R===void 0)R=t.TEXTURE0+K-1;if(J!==R)t.activeTexture(R),J=R}function rn(R,X,j){if(j===void 0)if(J===null)j=t.TEXTURE0+K-1;else j=J;let it=_t[j];if(it===void 0)it={type:void 0,texture:void 0},_t[j]=it;if(it.type!==R||it.texture!==X){if(J!==j)t.activeTexture(j),J=j;t.bindTexture(R,X||wt[R]),it.type=R,it.texture=X}}function te(){let R=_t[J];if(R!==void 0&&R.type!==void 0)t.bindTexture(R.type,null),R.type=void 0,R.texture=void 0}function Ee(){try{t.compressedTexImage2D(...arguments)}catch(R){Ct("WebGLState:",R)}}function ht(){try{t.compressedTexImage3D(...arguments)}catch(R){Ct("WebGLState:",R)}}function ie(){try{t.texSubImage2D(...arguments)}catch(R){Ct("WebGLState:",R)}}function It(){try{t.texSubImage3D(...arguments)}catch(R){Ct("WebGLState:",R)}}function Nt(){try{t.compressedTexSubImage2D(...arguments)}catch(R){Ct("WebGLState:",R)}}function Ce(){try{t.compressedTexSubImage3D(...arguments)}catch(R){Ct("WebGLState:",R)}}function E(){try{t.texStorage2D(...arguments)}catch(R){Ct("WebGLState:",R)}}function _(){try{t.texStorage3D(...arguments)}catch(R){Ct("WebGLState:",R)}}function F(){try{t.texImage2D(...arguments)}catch(R){Ct("WebGLState:",R)}}function et(){try{t.texImage3D(...arguments)}catch(R){Ct("WebGLState:",R)}}function Z(R){if(u[R]!==void 0)return u[R];else return t.getParameter(R)}function st(R,X){if(u[R]!==X)t.pixelStorei(R,X),u[R]=X}function ot(R){if(nt.equals(R)===!1)t.scissor(R.x,R.y,R.z,R.w),nt.copy(R)}function V(R){if(vt.equals(R)===!1)t.viewport(R.x,R.y,R.z,R.w),vt.copy(R)}function Y(R,X){let j=c.get(X);if(j===void 0)j=new WeakMap,c.set(X,j);let it=j.get(R);if(it===void 0)it=t.getUniformBlockIndex(X,R.name),t.uniformBlockBinding(X,it,it),j.set(R,it)}function at(R,X,j){let ut=c.get(X).get(R);if(l[ut]!==j)t.bindBufferBase(t.UNIFORM_BUFFER,ut,j),l[ut]=j}function At(){t.disable(t.BLEND),t.disable(t.CULL_FACE),t.disable(t.DEPTH_TEST),t.disable(t.POLYGON_OFFSET_FILL),t.disable(t.SCISSOR_TEST),t.disable(t.STENCIL_TEST),t.disable(t.SAMPLE_ALPHA_TO_COVERAGE),t.blendEquation(t.FUNC_ADD),t.blendFunc(t.ONE,t.ZERO),t.blendFuncSeparate(t.ONE,t.ZERO,t.ONE,t.ZERO),t.blendColor(0,0,0,0),t.colorMask(!0,!0,!0,!0),t.clearColor(0,0,0,0),t.depthMask(!0),t.depthFunc(t.LESS),a.setReversed(!1),t.clearDepth(1),t.stencilMask(4294967295),t.stencilFunc(t.ALWAYS,0,4294967295),t.stencilOp(t.KEEP,t.KEEP,t.KEEP),t.clearStencil(0),t.cullFace(t.BACK),t.frontFace(t.CCW),t.polygonOffset(0,0),t.activeTexture(t.TEXTURE0),t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindFramebuffer(t.DRAW_FRAMEBUFFER,null),t.bindFramebuffer(t.READ_FRAMEBUFFER,null),t.useProgram(null),t.lineWidth(1),t.scissor(0,0,t.canvas.width,t.canvas.height),t.viewport(0,0,t.canvas.width,t.canvas.height),t.pixelStorei(t.PACK_ALIGNMENT,4),t.pixelStorei(t.UNPACK_ALIGNMENT,4),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),t.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,t.BROWSER_DEFAULT_WEBGL),t.pixelStorei(t.PACK_ROW_LENGTH,0),t.pixelStorei(t.PACK_SKIP_PIXELS,0),t.pixelStorei(t.PACK_SKIP_ROWS,0),t.pixelStorei(t.UNPACK_ROW_LENGTH,0),t.pixelStorei(t.UNPACK_IMAGE_HEIGHT,0),t.pixelStorei(t.UNPACK_SKIP_PIXELS,0),t.pixelStorei(t.UNPACK_SKIP_ROWS,0),t.pixelStorei(t.UNPACK_SKIP_IMAGES,0),d={},u={},J=null,_t={},h={},l={},f=new WeakMap,x=[],y=null,m=!1,g=null,S=null,A=null,w=null,T=null,b=null,p=null,M=new kt(0,0,0),C=0,I=!1,P=null,G=null,N=null,U=null,q=null,nt.set(0,0,t.canvas.width,t.canvas.height),vt.set(0,0,t.canvas.width,t.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:yt,disable:Yt,bindFramebuffer:zt,getBoundFramebuffer:Ut,drawBuffers:ae,useProgram:Zt,setBlending:we,setMaterial:nn,setFlipSided:pe,setCullFace:Ae,setLineWidth:ke,setPolygonOffset:He,setScissorTest:sn,activeTexture:D,bindTexture:rn,unbindTexture:te,compressedTexImage2D:Ee,compressedTexImage3D:ht,texImage2D:F,texImage3D:et,pixelStorei:st,getParameter:Z,updateUBOMapping:Y,uniformBlockBinding:at,texStorage2D:E,texStorage3D:_,texSubImage2D:ie,texSubImage3D:It,compressedTexSubImage2D:Nt,compressedTexSubImage3D:Ce,scissor:ot,viewport:V,reset:At}}function u0(t,e,n,i,s,r,a){let o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Wt,d=new WeakMap,u=new Set,h,f=new WeakMap,x=new Set,y=new FinalizationRegistry((E)=>x.delete(E)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch(E){}function g(E,_){return m?new OffscreenCanvas(E,_):os("canvas")}function S(E,_,F){let et=1,Z=Ce(E);if(Z.width>F||Z.height>F)et=F/Math.max(Z.width,Z.height);if(et<1)if(typeof HTMLImageElement<"u"&&E instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&E instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&E instanceof ImageBitmap||typeof VideoFrame<"u"&&E instanceof VideoFrame){let st=Math.floor(et*Z.width),ot=Math.floor(et*Z.height);if(h===void 0)h=g(st,ot);let V=_?g(st,ot):h;return V.width=st,V.height=ot,V.getContext("2d").drawImage(E,0,0,st,ot),Lt("WebGLRenderer: Texture has been resized from ("+Z.width+"x"+Z.height+") to ("+st+"x"+ot+")."),V}else{if("data"in E)Lt("WebGLRenderer: Image in DataTexture is too big ("+Z.width+"x"+Z.height+").");return E}return E}function A(E){if(E.type===bn&&(e.has("OES_texture_float_linear")===!1||e.has("EXT_color_buffer_float")===!1))return!1;return E.generateMipmaps}function w(E){t.generateMipmap(E)}function T(E){if(E.isWebGLCubeRenderTarget)return t.TEXTURE_CUBE_MAP;if(E.isWebGL3DRenderTarget)return t.TEXTURE_3D;if(E.isWebGLArrayRenderTarget||E.isCompressedArrayTexture)return t.TEXTURE_2D_ARRAY;return t.TEXTURE_2D}function b(E,_,F,et,Z,st=!1){if(E!==null){if(t[E]!==void 0)return t[E];Lt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+E+"'")}let ot;if(et){if(ot=e.get("EXT_texture_norm16"),!ot)Lt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension")}let V=_;if(_===t.RED){if(F===t.FLOAT)V=t.R32F;if(F===t.HALF_FLOAT)V=t.R16F;if(F===t.UNSIGNED_BYTE)V=t.R8;if(F===t.UNSIGNED_SHORT&&ot)V=ot.R16_EXT;if(F===t.SHORT&&ot)V=ot.R16_SNORM_EXT}if(_===t.RED_INTEGER){if(F===t.UNSIGNED_BYTE)V=t.R8UI;if(F===t.UNSIGNED_SHORT)V=t.R16UI;if(F===t.UNSIGNED_INT)V=t.R32UI;if(F===t.BYTE)V=t.R8I;if(F===t.SHORT)V=t.R16I;if(F===t.INT)V=t.R32I}if(_===t.RG){if(F===t.FLOAT)V=t.RG32F;if(F===t.HALF_FLOAT)V=t.RG16F;if(F===t.UNSIGNED_BYTE)V=t.RG8;if(F===t.UNSIGNED_SHORT&&ot)V=ot.RG16_EXT;if(F===t.SHORT&&ot)V=ot.RG16_SNORM_EXT}if(_===t.RG_INTEGER){if(F===t.UNSIGNED_BYTE)V=t.RG8UI;if(F===t.UNSIGNED_SHORT)V=t.RG16UI;if(F===t.UNSIGNED_INT)V=t.RG32UI;if(F===t.BYTE)V=t.RG8I;if(F===t.SHORT)V=t.RG16I;if(F===t.INT)V=t.RG32I}if(_===t.RGB_INTEGER){if(F===t.UNSIGNED_BYTE)V=t.RGB8UI;if(F===t.UNSIGNED_SHORT)V=t.RGB16UI;if(F===t.UNSIGNED_INT)V=t.RGB32UI;if(F===t.BYTE)V=t.RGB8I;if(F===t.SHORT)V=t.RGB16I;if(F===t.INT)V=t.RGB32I}if(_===t.RGBA_INTEGER){if(F===t.UNSIGNED_BYTE)V=t.RGBA8UI;if(F===t.UNSIGNED_SHORT)V=t.RGBA16UI;if(F===t.UNSIGNED_INT)V=t.RGBA32UI;if(F===t.BYTE)V=t.RGBA8I;if(F===t.SHORT)V=t.RGBA16I;if(F===t.INT)V=t.RGBA32I}if(_===t.RGB){if(F===t.UNSIGNED_SHORT&&ot)V=ot.RGB16_EXT;if(F===t.SHORT&&ot)V=ot.RGB16_SNORM_EXT;if(F===t.UNSIGNED_INT_5_9_9_9_REV)V=t.RGB9_E5;if(F===t.UNSIGNED_INT_10F_11F_11F_REV)V=t.R11F_G11F_B10F}if(_===t.RGBA){let Y=st?to:Gt.getTransfer(Z);if(F===t.FLOAT)V=t.RGBA32F;if(F===t.HALF_FLOAT)V=t.RGBA16F;if(F===t.UNSIGNED_BYTE)V=Y===ne?t.SRGB8_ALPHA8:t.RGBA8;if(F===t.UNSIGNED_SHORT&&ot)V=ot.RGBA16_EXT;if(F===t.SHORT&&ot)V=ot.RGBA16_SNORM_EXT;if(F===t.UNSIGNED_SHORT_4_4_4_4)V=t.RGBA4;if(F===t.UNSIGNED_SHORT_5_5_5_1)V=t.RGB5_A1}if(V===t.R16F||V===t.R32F||V===t.RG16F||V===t.RG32F||V===t.RGBA16F||V===t.RGBA32F)e.get("EXT_color_buffer_float");return V}function p(E,_){let F;if(E){if(_===null||_===dn||_===di)F=t.DEPTH24_STENCIL8;else if(_===bn)F=t.DEPTH32F_STENCIL8;else if(_===ds)F=t.DEPTH24_STENCIL8,Lt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")}else if(_===null||_===dn||_===di)F=t.DEPTH_COMPONENT24;else if(_===bn)F=t.DEPTH_COMPONENT32F;else if(_===ds)F=t.DEPTH_COMPONENT16;return F}function M(E,_){if(A(E)===!0||E.isFramebufferTexture&&E.minFilter!==Ue&&E.minFilter!==ye)return Math.log2(Math.max(_.width,_.height))+1;else if(E.mipmaps.length>0)return E.mipmaps.length;else if(E.isCompressedTexture&&Array.isArray(E.image))return _.mipmaps.length;else return 1}function C(E){let _=new WeakRef(E);i.get(E).__ref=_,x.add(_),y.register(E,_,_)}function I(E){let _=i.get(E).__ref;if(_===void 0)return;x.delete(_),y.unregister(_)}function P(E){N(E.target)}function G(E){U(E.target)}function N(E){if(E.removeEventListener("dispose",P),I(E),K(E),E.isVideoTexture)d.delete(E);if(E.isHTMLTexture)u.delete(E)}function U(E){E.removeEventListener("dispose",G),I(E),tt(E)}function q(){for(let E of x){let _=E.deref();if(_===void 0)continue;if(_.isRenderTarget===!0)U(_);else N(_)}x.clear(),u.clear()}function K(E){let _=i.get(E);if(_.__webglInit===void 0)return;let F=E.source,et=f.get(F);if(et){let Z=et[_.__cacheKey];if(Z.usedTimes--,Z.usedTimes===0)O(E);if(Object.keys(et).length===0)f.delete(F)}i.remove(E)}function O(E){let _=i.get(E);t.deleteTexture(_.__webglTexture);let F=E.source,et=f.get(F);delete et[_.__cacheKey],a.memory.textures--}function tt(E){let _=i.get(E);if(_.__depthDisposeCallback)_.__depthDisposeCallback();let F=E.depthTexture;if(F&&F.renderTarget===E)N(F);if(E.isWebGLCubeRenderTarget)for(let Z=0;Z<6;Z++){if(Array.isArray(_.__webglFramebuffer[Z]))for(let st=0;st<_.__webglFramebuffer[Z].length;st++)t.deleteFramebuffer(_.__webglFramebuffer[Z][st]);else t.deleteFramebuffer(_.__webglFramebuffer[Z]);if(_.__webglDepthbuffer)t.deleteRenderbuffer(_.__webglDepthbuffer[Z])}else{if(Array.isArray(_.__webglFramebuffer))for(let Z=0;Z<_.__webglFramebuffer.length;Z++)t.deleteFramebuffer(_.__webglFramebuffer[Z]);else t.deleteFramebuffer(_.__webglFramebuffer);if(_.__webglDepthbuffer)t.deleteRenderbuffer(_.__webglDepthbuffer);if(_.__webglMultisampledFramebuffer)t.deleteFramebuffer(_.__webglMultisampledFramebuffer);if(_.__webglColorRenderbuffer){for(let Z=0;Z<_.__webglColorRenderbuffer.length;Z++)if(_.__webglColorRenderbuffer[Z])t.deleteRenderbuffer(_.__webglColorRenderbuffer[Z])}if(_.__webglDepthRenderbuffer)t.deleteRenderbuffer(_.__webglDepthRenderbuffer)}let et=E.textures;for(let Z=0,st=et.length;Z<st;Z++){let ot=i.get(et[Z]);if(ot.__webglTexture)t.deleteTexture(ot.__webglTexture),a.memory.textures--;i.remove(et[Z])}i.remove(E)}let k=0;function J(){k=0}function _t(){return k}function gt(E){k=E}function Q(){let E=k;if(E>=s.maxTextures)Lt("WebGLTextures: Trying to use "+(E+1)+" texture units while this GPU supports only "+s.maxTextures);return k+=1,E}function nt(E){let _=[];return _.push(E.wrapS),_.push(E.wrapT),_.push(E.wrapR||0),_.push(E.magFilter),_.push(E.minFilter),_.push(E.anisotropy),_.push(E.internalFormat),_.push(E.format),_.push(E.type),_.push(E.generateMipmaps),_.push(E.mipmapsAutoUpdate),_.push(E.premultiplyAlpha),_.push(E.flipY),_.push(E.unpackAlignment),_.push(E.colorSpace),_.join()}function vt(E,_){let F=i.get(E);if(E.isVideoTexture)It(E);if(E.isRenderTargetTexture===!1&&E.isExternalTexture!==!0&&E.version>0&&F.__version!==E.version){let et=E.image;if(et===null)Lt("WebGLRenderer: Texture marked for update but no image data found.");else if(et.complete===!1)Lt("WebGLRenderer: Texture marked for update but image is incomplete");else{we(F,E,_);return}}else if(E.isExternalTexture)F.__webglTexture=E.sourceTexture?E.sourceTexture:null;n.bindTexture(t.TEXTURE_2D,F.__webglTexture,t.TEXTURE0+_)}function Tt(E,_){let F=i.get(E);if(E.isRenderTargetTexture===!1&&E.version>0&&F.__version!==E.version){we(F,E,_);return}else if(E.isExternalTexture)F.__webglTexture=E.sourceTexture?E.sourceTexture:null;n.bindTexture(t.TEXTURE_2D_ARRAY,F.__webglTexture,t.TEXTURE0+_)}function wt(E,_){let F=i.get(E);if(E.isRenderTargetTexture===!1&&E.version>0&&F.__version!==E.version){we(F,E,_);return}n.bindTexture(t.TEXTURE_3D,F.__webglTexture,t.TEXTURE0+_)}function yt(E,_){let F=i.get(E);if(E.version>0&&F.__version!==E.version){nn(F,E,_);return}n.bindTexture(t.TEXTURE_CUBE_MAP,F.__webglTexture,t.TEXTURE0+_)}let Yt={[fc]:t.REPEAT,[ir]:t.CLAMP_TO_EDGE,[pc]:t.MIRRORED_REPEAT},zt={[Ue]:t.NEAREST,[sr]:t.NEAREST_MIPMAP_NEAREST,[ga]:t.NEAREST_MIPMAP_LINEAR,[ye]:t.LINEAR,[mc]:t.LINEAR_MIPMAP_NEAREST,[qi]:t.LINEAR_MIPMAP_LINEAR},Ut={[Ec]:t.NEVER,[io]:t.ALWAYS,[Tc]:t.LESS,[eo]:t.LEQUAL,[wc]:t.EQUAL,[no]:t.GEQUAL,[Ac]:t.GREATER,[Rc]:t.NOTEQUAL};function ae(E,_){let{magFilter:F,minFilter:et}=_;if(_.type===bn&&_.format!==fi&&_.format!==zn&&e.has("OES_texture_float_linear")===!1){if(F!==Ue||et!==Ue&&et!==sr)yn("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering.");F=Ue,et=et!==Ue&&et!==ye&&_.mipmaps.length>0?sr:Ue}if(t.texParameteri(E,t.TEXTURE_WRAP_S,Yt[_.wrapS]),t.texParameteri(E,t.TEXTURE_WRAP_T,Yt[_.wrapT]),E===t.TEXTURE_3D||E===t.TEXTURE_2D_ARRAY)t.texParameteri(E,t.TEXTURE_WRAP_R,Yt[_.wrapR]);if(t.texParameteri(E,t.TEXTURE_MAG_FILTER,zt[F]),t.texParameteri(E,t.TEXTURE_MIN_FILTER,zt[et]),_.compareFunction)t.texParameteri(E,t.TEXTURE_COMPARE_MODE,t.COMPARE_REF_TO_TEXTURE),t.texParameteri(E,t.TEXTURE_COMPARE_FUNC,Ut[_.compareFunction]);if(e.has("EXT_texture_filter_anisotropic")===!0){if(_.magFilter===Ue)return;if(_.minFilter!==ga&&_.minFilter!==qi)return;if(_.type===bn&&e.has("OES_texture_float_linear")===!1)return;if(_.anisotropy>1||i.get(_).__currentAnisotropy){let Z=e.get("EXT_texture_filter_anisotropic");t.texParameterf(E,Z.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(_.anisotropy,s.getMaxAnisotropy())),i.get(_).__currentAnisotropy=_.anisotropy}}}function Zt(E,_){let F=!1;if(E.__webglInit===void 0)E.__webglInit=!0,_.addEventListener("dispose",P),C(_);let et=_.source,Z=f.get(et);if(Z===void 0)Z={},f.set(et,Z);let st=nt(_);if(st!==E.__cacheKey){if(Z[st]===void 0)Z[st]={texture:t.createTexture(),usedTimes:0},a.memory.textures++,F=!0;Z[st].usedTimes++;let ot=Z[E.__cacheKey];if(ot!==void 0){if(Z[E.__cacheKey].usedTimes--,ot.usedTimes===0)O(_)}E.__cacheKey=st,E.__webglTexture=Z[st].texture}return F}function fe(E,_,F){return Math.floor(Math.floor(E/F)/_)}function ge(E,_,F,et){let st=E.updateRanges;if(st.length===0)n.texSubImage2D(t.TEXTURE_2D,0,0,0,_.width,_.height,F,et,_.data);else{st.sort((At,R)=>At.start-R.start);let ot=0;for(let At=1;At<st.length;At++){let R=st[ot],X=st[At],j=R.start+R.count,it=fe(X.start,_.width,4),ut=fe(R.start,_.width,4);if(X.start<=j+1&&it===ut&&fe(X.start+X.count-1,_.width,4)===it)R.count=Math.max(R.count,X.start+X.count-R.start);else++ot,st[ot]=X}st.length=ot+1;let V=n.getParameter(t.UNPACK_ROW_LENGTH),Y=n.getParameter(t.UNPACK_SKIP_PIXELS),at=n.getParameter(t.UNPACK_SKIP_ROWS);n.pixelStorei(t.UNPACK_ROW_LENGTH,_.width);for(let At=0,R=st.length;At<R;At++){let X=st[At],j=Math.floor(X.start/4),it=Math.ceil(X.count/4),ut=j%_.width,pt=Math.floor(j/_.width),xt=it,rt=1;n.pixelStorei(t.UNPACK_SKIP_PIXELS,ut),n.pixelStorei(t.UNPACK_SKIP_ROWS,pt),n.texSubImage2D(t.TEXTURE_2D,0,ut,pt,xt,1,F,et,_.data)}E.clearUpdateRanges(),n.pixelStorei(t.UNPACK_ROW_LENGTH,V),n.pixelStorei(t.UNPACK_SKIP_PIXELS,Y),n.pixelStorei(t.UNPACK_SKIP_ROWS,at)}}function we(E,_,F){let et=t.TEXTURE_2D;if(_.isDataArrayTexture||_.isCompressedArrayTexture)et=t.TEXTURE_2D_ARRAY;if(_.isData3DTexture)et=t.TEXTURE_3D;let Z=Zt(E,_),st=_.source;n.bindTexture(et,E.__webglTexture,t.TEXTURE0+F);let ot=i.get(st);if(st.version!==ot.__version||Z===!0){if(n.activeTexture(t.TEXTURE0+F),(typeof ImageBitmap<"u"&&_.image instanceof ImageBitmap)===!1){let rt=Gt.getPrimaries(Gt.workingColorSpace),Ft=_.colorSpace===mi?null:Gt.getPrimaries(_.colorSpace),Et=_.colorSpace===mi||rt===Ft?t.NONE:t.BROWSER_DEFAULT_WEBGL;n.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,_.flipY),n.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),n.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,Et)}n.pixelStorei(t.UNPACK_ALIGNMENT,_.unpackAlignment);let Y=S(_.image,!1,s.maxTextureSize);Y=Nt(_,Y);let at=r.convert(_.format,_.colorSpace),At=r.convert(_.type),R=b(_.internalFormat,at,At,_.normalized,_.colorSpace,_.isVideoTexture);ae(et,_);let X,j=_.mipmaps,it=_.isVideoTexture!==!0,ut=ot.__version===void 0||Z===!0,pt=st.dataReady,xt=M(_,Y);if(_.isDepthTexture){if(R=p(_.format===zn,_.type),ut)if(it)n.texStorage2D(t.TEXTURE_2D,1,R,Y.width,Y.height);else n.texImage2D(t.TEXTURE_2D,0,R,Y.width,Y.height,0,at,At,null)}else if(_.isDataTexture)if(j.length>0){if(it&&ut)n.texStorage2D(t.TEXTURE_2D,xt,R,j[0].width,j[0].height);for(let rt=0,Ft=j.length;rt<Ft;rt++)if(X=j[rt],it){if(pt)n.texSubImage2D(t.TEXTURE_2D,rt,0,0,X.width,X.height,at,At,X.data)}else n.texImage2D(t.TEXTURE_2D,rt,R,X.width,X.height,0,at,At,X.data);_.generateMipmaps=!1}else if(it){if(ut)n.texStorage2D(t.TEXTURE_2D,xt,R,Y.width,Y.height);if(pt)ge(_,Y,at,At)}else n.texImage2D(t.TEXTURE_2D,0,R,Y.width,Y.height,0,at,At,Y.data);else if(_.isCompressedTexture)if(_.isCompressedArrayTexture){if(it&&ut)n.texStorage3D(t.TEXTURE_2D_ARRAY,xt,R,j[0].width,j[0].height,Y.depth);for(let rt=0,Ft=j.length;rt<Ft;rt++)if(X=j[rt],_.format!==fn)if(at!==null)if(it){if(pt)if(_.layerUpdates.size>0){let Et=Co(X.width,X.height,_.format,_.type);for(let dt of _.layerUpdates){let Bt=X.data.subarray(dt*Et/X.data.BYTES_PER_ELEMENT,(dt+1)*Et/X.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(t.TEXTURE_2D_ARRAY,rt,0,0,dt,X.width,X.height,1,at,Bt)}}else n.compressedTexSubImage3D(t.TEXTURE_2D_ARRAY,rt,0,0,0,X.width,X.height,Y.depth,at,X.data)}else n.compressedTexImage3D(t.TEXTURE_2D_ARRAY,rt,R,X.width,X.height,Y.depth,0,X.data,0,0);else Lt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(it){if(pt)n.texSubImage3D(t.TEXTURE_2D_ARRAY,rt,0,0,0,X.width,X.height,Y.depth,at,At,X.data)}else n.texImage3D(t.TEXTURE_2D_ARRAY,rt,R,X.width,X.height,Y.depth,0,at,At,X.data);if(_.layerUpdates.size>0)_.clearLayerUpdates()}else{if(it&&ut)n.texStorage2D(t.TEXTURE_2D,xt,R,j[0].width,j[0].height);for(let rt=0,Ft=j.length;rt<Ft;rt++)if(X=j[rt],_.format!==fn)if(at!==null)if(it){if(pt)n.compressedTexSubImage2D(t.TEXTURE_2D,rt,0,0,X.width,X.height,at,X.data)}else n.compressedTexImage2D(t.TEXTURE_2D,rt,R,X.width,X.height,0,X.data);else Lt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(it){if(pt)n.texSubImage2D(t.TEXTURE_2D,rt,0,0,X.width,X.height,at,At,X.data)}else n.texImage2D(t.TEXTURE_2D,rt,R,X.width,X.height,0,at,At,X.data)}else if(_.isDataArrayTexture)if(it){if(ut)n.texStorage3D(t.TEXTURE_2D_ARRAY,xt,R,Y.width,Y.height,Y.depth);if(pt)if(_.layerUpdates.size>0){let rt=Co(Y.width,Y.height,_.format,_.type);for(let Ft of _.layerUpdates){let Et=Y.data.subarray(Ft*rt/Y.data.BYTES_PER_ELEMENT,(Ft+1)*rt/Y.data.BYTES_PER_ELEMENT);n.texSubImage3D(t.TEXTURE_2D_ARRAY,0,0,0,Ft,Y.width,Y.height,1,at,At,Et)}_.clearLayerUpdates()}else n.texSubImage3D(t.TEXTURE_2D_ARRAY,0,0,0,0,Y.width,Y.height,Y.depth,at,At,Y.data)}else n.texImage3D(t.TEXTURE_2D_ARRAY,0,R,Y.width,Y.height,Y.depth,0,at,At,Y.data);else if(_.isData3DTexture)if(it){if(ut)n.texStorage3D(t.TEXTURE_3D,xt,R,Y.width,Y.height,Y.depth);if(pt)n.texSubImage3D(t.TEXTURE_3D,0,0,0,0,Y.width,Y.height,Y.depth,at,At,Y.data)}else n.texImage3D(t.TEXTURE_3D,0,R,Y.width,Y.height,Y.depth,0,at,At,Y.data);else if(_.isFramebufferTexture){if(ut)if(it)n.texStorage2D(t.TEXTURE_2D,xt,R,Y.width,Y.height);else{let rt=Y.width,Ft=Y.height;for(let Et=0;Et<xt;Et++)n.texImage2D(t.TEXTURE_2D,Et,R,rt,Ft,0,at,At,null),rt>>=1,Ft>>=1}}else if(_.isHTMLTexture){if(typeof t.texElementSubImage2D==="function"){let rt=t.canvas;if(rt.getAttribute("content")!=="drawable")rt.setAttribute("content","drawable");if(!Y.hasAttribute("drawable"))Y.setAttribute("drawable","");if(Y.parentNode!==rt){rt.appendChild(Y),u.add(_),rt.onpaint=(Bt)=>{let xe=Bt.changedElements;for(let $e of u)if(xe.includes($e.image))$e.needsUpdate=!0},rt.requestPaint();return}let Ft;try{Ft=rt.getElementImageDefaultSize(Y)}catch(Bt){if(Bt.name!=="InvalidStateError")throw Bt;rt.requestPaint();return}let Et=Math.ceil(Ft.width),dt=Math.ceil(Ft.height);if(Et===0||dt===0)return;if(ut||E.__width!==Et||E.__height!==dt)n.texImage2D(t.TEXTURE_2D,0,t.RGBA8,Et,dt,0,t.RGBA,t.UNSIGNED_BYTE,null),E.__width=Et,E.__height=dt;t.texElementSubImage2D(t.TEXTURE_2D,0,0,0,Y,{width:Et,height:dt}),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE)}}else if(j.length>0){if(it&&ut){let rt=Ce(j[0]);n.texStorage2D(t.TEXTURE_2D,xt,R,rt.width,rt.height)}for(let rt=0,Ft=j.length;rt<Ft;rt++)if(X=j[rt],it){if(pt)n.texSubImage2D(t.TEXTURE_2D,rt,0,0,at,At,X)}else n.texImage2D(t.TEXTURE_2D,rt,R,at,At,X);_.generateMipmaps=!1}else if(it){if(ut){let rt=Ce(Y);n.texStorage2D(t.TEXTURE_2D,xt,R,rt.width,rt.height)}if(pt)n.texSubImage2D(t.TEXTURE_2D,0,0,0,at,At,Y)}else n.texImage2D(t.TEXTURE_2D,0,R,at,At,Y);if(A(_)&&_.mipmapsAutoUpdate===!0)w(et);if(ot.__version=st.version,_.onUpdate)_.onUpdate(_)}E.__version=_.version}function nn(E,_,F){if(_.image.length!==6)return;let et=Zt(E,_),Z=_.source;n.bindTexture(t.TEXTURE_CUBE_MAP,E.__webglTexture,t.TEXTURE0+F);let st=i.get(Z);if(Z.version!==st.__version||et===!0){n.activeTexture(t.TEXTURE0+F);let ot=Gt.getPrimaries(Gt.workingColorSpace),V=_.colorSpace===mi?null:Gt.getPrimaries(_.colorSpace),Y=_.colorSpace===mi||ot===V?t.NONE:t.BROWSER_DEFAULT_WEBGL;n.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,_.flipY),n.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),n.pixelStorei(t.UNPACK_ALIGNMENT,_.unpackAlignment),n.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,Y);let at=_.isCompressedTexture||_.image[0].isCompressedTexture,At=_.image[0]&&_.image[0].isDataTexture,R=[];for(let dt=0;dt<6;dt++){if(!at&&!At)R[dt]=S(_.image[dt],!0,s.maxCubemapSize);else R[dt]=At?_.image[dt].image:_.image[dt];R[dt]=Nt(_,R[dt])}let X=R[0],j=r.convert(_.format,_.colorSpace),it=r.convert(_.type),ut=b(_.internalFormat,j,it,_.normalized,_.colorSpace),pt=_.isVideoTexture!==!0,xt=st.__version===void 0||et===!0,rt=Z.dataReady,Ft=M(_,X);ae(t.TEXTURE_CUBE_MAP,_);let Et;if(_.isDepthTexture){if(ut=p(_.format===zn,_.type),xt)if(pt)n.texStorage2D(t.TEXTURE_CUBE_MAP,1,ut,X.width,X.height);else for(let dt=0;dt<6;dt++)n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,ut,X.width,X.height,0,j,it,null)}else if(at){if(pt&&xt)n.texStorage2D(t.TEXTURE_CUBE_MAP,Ft,ut,X.width,X.height);for(let dt=0;dt<6;dt++){Et=R[dt].mipmaps;for(let Bt=0;Bt<Et.length;Bt++){let xe=Et[Bt];if(_.format!==fn)if(j!==null)if(pt){if(rt)n.compressedTexSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt,0,0,xe.width,xe.height,j,xe.data)}else n.compressedTexImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt,ut,xe.width,xe.height,0,xe.data);else Lt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()");else if(pt){if(rt)n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt,0,0,xe.width,xe.height,j,it,xe.data)}else n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt,ut,xe.width,xe.height,0,j,it,xe.data)}}}else{if(Et=_.mipmaps,pt&&xt){if(Et.length>0)Ft++;let dt=Ce(R[0]);n.texStorage2D(t.TEXTURE_CUBE_MAP,Ft,ut,dt.width,dt.height)}for(let dt=0;dt<6;dt++)if(At){if(pt){if(rt)n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,0,0,R[dt].width,R[dt].height,j,it,R[dt].data)}else n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,ut,R[dt].width,R[dt].height,0,j,it,R[dt].data);for(let Bt=0;Bt<Et.length;Bt++){let $e=Et[Bt].image[dt].image;if(pt){if(rt)n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt+1,0,0,$e.width,$e.height,j,it,$e.data)}else n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt+1,ut,$e.width,$e.height,0,j,it,$e.data)}}else{if(pt){if(rt)n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,0,0,j,it,R[dt])}else n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,ut,j,it,R[dt]);for(let Bt=0;Bt<Et.length;Bt++){let xe=Et[Bt];if(pt){if(rt)n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt+1,0,0,j,it,xe.image[dt])}else n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Bt+1,ut,j,it,xe.image[dt])}}}if(A(_)&&_.mipmapsAutoUpdate===!0)w(t.TEXTURE_CUBE_MAP);if(st.__version=Z.version,_.onUpdate)_.onUpdate(_)}E.__version=_.version}function pe(E,_,F,et,Z,st){let ot=r.convert(F.format,F.colorSpace),V=r.convert(F.type),Y=b(F.internalFormat,ot,V,F.normalized,F.colorSpace),at=i.get(_),At=i.get(F);if(At.__renderTarget=_,!at.__hasExternalTextures){let R=Math.max(1,_.width>>st),X=Math.max(1,_.height>>st);if(Z===t.TEXTURE_3D||Z===t.TEXTURE_2D_ARRAY)n.texImage3D(Z,st,Y,R,X,_.depth,0,ot,V,null);else n.texImage2D(Z,st,Y,R,X,0,ot,V,null)}if(n.bindFramebuffer(t.FRAMEBUFFER,E),ie(_))o.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,et,Z,At.__webglTexture,0,ht(_));else if(Z===t.TEXTURE_2D||Z>=t.TEXTURE_CUBE_MAP_POSITIVE_X&&Z<=t.TEXTURE_CUBE_MAP_NEGATIVE_Z)t.framebufferTexture2D(t.FRAMEBUFFER,et,Z,At.__webglTexture,st);n.bindFramebuffer(t.FRAMEBUFFER,null)}function Ae(E,_,F){if(t.bindRenderbuffer(t.RENDERBUFFER,E),_.depthBuffer){let et=_.depthTexture,Z=et&&et.isDepthTexture?et.type:null,st=p(_.stencilBuffer,Z),ot=_.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT;if(ie(_))o.renderbufferStorageMultisampleEXT(t.RENDERBUFFER,ht(_),st,_.width,_.height);else if(F)t.renderbufferStorageMultisample(t.RENDERBUFFER,ht(_),st,_.width,_.height);else t.renderbufferStorage(t.RENDERBUFFER,st,_.width,_.height);t.framebufferRenderbuffer(t.FRAMEBUFFER,ot,t.RENDERBUFFER,E)}else{let et=_.textures;for(let Z=0;Z<et.length;Z++){let st=et[Z],ot=r.convert(st.format,st.colorSpace),V=r.convert(st.type),Y=b(st.internalFormat,ot,V,st.normalized,st.colorSpace);if(ie(_))o.renderbufferStorageMultisampleEXT(t.RENDERBUFFER,ht(_),Y,_.width,_.height);else if(F)t.renderbufferStorageMultisample(t.RENDERBUFFER,ht(_),Y,_.width,_.height);else t.renderbufferStorage(t.RENDERBUFFER,Y,_.width,_.height)}}t.bindRenderbuffer(t.RENDERBUFFER,null)}function ke(E,_,F){let et=_.isWebGLCubeRenderTarget===!0;if(n.bindFramebuffer(t.FRAMEBUFFER,E),!(_.depthTexture&&_.depthTexture.isDepthTexture))throw Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let Z=i.get(_.depthTexture);Z.__renderTarget=_;let st=et?_.depthTexture.image[0]:_.depthTexture.image;if(!Z.__webglTexture||st.width!==_.width||st.height!==_.height)st.width=_.width,st.height=_.height,_.depthTexture.needsUpdate=!0;if(et)yt(_.depthTexture,0);else vt(_.depthTexture,0);let ot=Z.__webglTexture,V=ht(_),Y=et?t.TEXTURE_CUBE_MAP_POSITIVE_X+F:t.TEXTURE_2D,at=_.depthTexture.format===zn?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT;if(_.depthTexture.format===fi)if(ie(_))o.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,at,Y,ot,0,V);else t.framebufferTexture2D(t.FRAMEBUFFER,at,Y,ot,0);else if(_.depthTexture.format===zn)if(ie(_))o.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,at,Y,ot,0,V);else t.framebufferTexture2D(t.FRAMEBUFFER,at,Y,ot,0);else throw Error("THREE.WebGLTextures: Unknown depthTexture format.")}function He(E){let _=i.get(E),F=E.isWebGLCubeRenderTarget===!0;if(_.__boundDepthTexture!==E.depthTexture){let et=E.depthTexture;if(_.__depthDisposeCallback)_.__depthDisposeCallback();if(et){let Z=()=>{delete _.__boundDepthTexture,delete _.__depthDisposeCallback,et.removeEventListener("dispose",Z)};et.addEventListener("dispose",Z),_.__depthDisposeCallback=Z}_.__boundDepthTexture=et}if(E.depthTexture&&!_.__autoAllocateDepthBuffer)if(F)for(let et=0;et<6;et++)ke(_.__webglFramebuffer[et],E,et);else if(E.texture.mipmaps.length>0)ke(_.__webglFramebuffer[0],E,0);else ke(_.__webglFramebuffer,E,0);else if(F){_.__webglDepthbuffer=[];for(let et=0;et<6;et++)if(n.bindFramebuffer(t.FRAMEBUFFER,_.__webglFramebuffer[et]),_.__webglDepthbuffer[et]===void 0)_.__webglDepthbuffer[et]=t.createRenderbuffer(),Ae(_.__webglDepthbuffer[et],E,!1);else{let Z=E.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,st=_.__webglDepthbuffer[et];t.bindRenderbuffer(t.RENDERBUFFER,st),t.framebufferRenderbuffer(t.FRAMEBUFFER,Z,t.RENDERBUFFER,st)}}else{if(E.texture.mipmaps.length>0)n.bindFramebuffer(t.FRAMEBUFFER,_.__webglFramebuffer[0]);else n.bindFramebuffer(t.FRAMEBUFFER,_.__webglFramebuffer);if(_.__webglDepthbuffer===void 0)_.__webglDepthbuffer=t.createRenderbuffer(),Ae(_.__webglDepthbuffer,E,!1);else{let Z=E.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,st=_.__webglDepthbuffer;t.bindRenderbuffer(t.RENDERBUFFER,st),t.framebufferRenderbuffer(t.FRAMEBUFFER,Z,t.RENDERBUFFER,st)}}n.bindFramebuffer(t.FRAMEBUFFER,null)}function sn(E,_,F){let et=i.get(E);if(_!==void 0)pe(et.__webglFramebuffer,E,E.texture,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,0);if(F!==void 0)He(E)}function D(E){let _=E.texture,F=i.get(E),et=i.get(_);E.addEventListener("dispose",G),C(E);let Z=E.textures,st=E.isWebGLCubeRenderTarget===!0,ot=Z.length>1;if(!ot){if(et.__webglTexture===void 0)et.__webglTexture=t.createTexture();et.__version=_.version,a.memory.textures++}if(st){F.__webglFramebuffer=[];for(let V=0;V<6;V++)if(_.mipmaps.length>0){F.__webglFramebuffer[V]=[];for(let Y=0;Y<_.mipmaps.length;Y++)F.__webglFramebuffer[V][Y]=t.createFramebuffer()}else F.__webglFramebuffer[V]=t.createFramebuffer()}else{if(_.mipmaps.length>0){F.__webglFramebuffer=[];for(let V=0;V<_.mipmaps.length;V++)F.__webglFramebuffer[V]=t.createFramebuffer()}else F.__webglFramebuffer=t.createFramebuffer();if(ot)for(let V=0,Y=Z.length;V<Y;V++){let at=i.get(Z[V]);if(at.__webglTexture===void 0)at.__webglTexture=t.createTexture(),a.memory.textures++}if(E.samples>0&&ie(E)===!1){F.__webglMultisampledFramebuffer=t.createFramebuffer(),F.__webglColorRenderbuffer=[],n.bindFramebuffer(t.FRAMEBUFFER,F.__webglMultisampledFramebuffer);for(let V=0;V<Z.length;V++){let Y=Z[V];F.__webglColorRenderbuffer[V]=t.createRenderbuffer(),t.bindRenderbuffer(t.RENDERBUFFER,F.__webglColorRenderbuffer[V]);let at=r.convert(Y.format,Y.colorSpace),At=r.convert(Y.type),R=b(Y.internalFormat,at,At,Y.normalized,Y.colorSpace,E.isXRRenderTarget===!0),X=ht(E);t.renderbufferStorageMultisample(t.RENDERBUFFER,X,R,E.width,E.height),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+V,t.RENDERBUFFER,F.__webglColorRenderbuffer[V])}if(t.bindRenderbuffer(t.RENDERBUFFER,null),E.depthBuffer)F.__webglDepthRenderbuffer=t.createRenderbuffer(),Ae(F.__webglDepthRenderbuffer,E,!0);n.bindFramebuffer(t.FRAMEBUFFER,null)}}if(st){n.bindTexture(t.TEXTURE_CUBE_MAP,et.__webglTexture),ae(t.TEXTURE_CUBE_MAP,_);for(let V=0;V<6;V++)if(_.mipmaps.length>0)for(let Y=0;Y<_.mipmaps.length;Y++)pe(F.__webglFramebuffer[V][Y],E,_,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+V,Y);else pe(F.__webglFramebuffer[V],E,_,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+V,0);if(A(_))w(t.TEXTURE_CUBE_MAP);else if(_.mipmaps.length>0)t.texParameteri(t.TEXTURE_CUBE_MAP,t.TEXTURE_MAX_LEVEL,_.mipmaps.length-1);n.unbindTexture()}else if(ot){for(let V=0,Y=Z.length;V<Y;V++){let at=Z[V],At=i.get(at),R=t.TEXTURE_2D;if(E.isWebGL3DRenderTarget||E.isWebGLArrayRenderTarget)R=E.isWebGL3DRenderTarget?t.TEXTURE_3D:t.TEXTURE_2D_ARRAY;if(n.bindTexture(R,At.__webglTexture),ae(R,at),pe(F.__webglFramebuffer,E,at,t.COLOR_ATTACHMENT0+V,R,0),A(at))w(R)}n.unbindTexture()}else{let V=t.TEXTURE_2D;if(E.isWebGL3DRenderTarget||E.isWebGLArrayRenderTarget)V=E.isWebGL3DRenderTarget?t.TEXTURE_3D:t.TEXTURE_2D_ARRAY;if(n.bindTexture(V,et.__webglTexture),ae(V,_),_.mipmaps.length>0)for(let Y=0;Y<_.mipmaps.length;Y++)pe(F.__webglFramebuffer[Y],E,_,t.COLOR_ATTACHMENT0,V,Y);else pe(F.__webglFramebuffer,E,_,t.COLOR_ATTACHMENT0,V,0);if(A(_))w(V);else if(_.mipmaps.length>0)t.texParameteri(V,t.TEXTURE_MAX_LEVEL,_.mipmaps.length-1);n.unbindTexture()}if(E.depthBuffer)He(E)}function rn(E){let _=E.textures;for(let F=0,et=_.length;F<et;F++){let Z=_[F];if(A(Z)&&Z.mipmapsAutoUpdate===!0){let st=T(E),ot=i.get(Z).__webglTexture;n.bindTexture(st,ot),w(st),n.unbindTexture()}}}let te=[];function Ee(E){if(E.samples>0){if(ie(E)===!1){let{textures:_,width:F,height:et}=E,Z=t.COLOR_BUFFER_BIT,st=E.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,ot=i.get(E),V=_.length>1;if(V)for(let at=0;at<_.length;at++)n.bindFramebuffer(t.FRAMEBUFFER,ot.__webglMultisampledFramebuffer),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+at,t.RENDERBUFFER,null),n.bindFramebuffer(t.FRAMEBUFFER,ot.__webglFramebuffer),t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0+at,t.TEXTURE_2D,null,0);if(n.bindFramebuffer(t.READ_FRAMEBUFFER,ot.__webglMultisampledFramebuffer),E.texture.mipmaps.length>0)n.bindFramebuffer(t.DRAW_FRAMEBUFFER,ot.__webglFramebuffer[0]);else n.bindFramebuffer(t.DRAW_FRAMEBUFFER,ot.__webglFramebuffer);for(let at=0;at<_.length;at++){if(E.resolveDepthBuffer){if(E.depthBuffer)Z|=t.DEPTH_BUFFER_BIT;if(E.stencilBuffer&&E.resolveStencilBuffer)Z|=t.STENCIL_BUFFER_BIT}if(V){t.framebufferRenderbuffer(t.READ_FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.RENDERBUFFER,ot.__webglColorRenderbuffer[at]);let At=i.get(_[at]).__webglTexture;t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,At,0)}if(t.blitFramebuffer(0,0,F,et,0,0,F,et,Z,t.NEAREST),l===!0){if(te.length=0,te.push(t.COLOR_ATTACHMENT0+at),E.depthBuffer&&E.storeMultisampledDepthBuffer===!1)te.push(st);t.invalidateFramebuffer(t.READ_FRAMEBUFFER,te)}}if(n.bindFramebuffer(t.READ_FRAMEBUFFER,null),n.bindFramebuffer(t.DRAW_FRAMEBUFFER,null),V)for(let at=0;at<_.length;at++){n.bindFramebuffer(t.FRAMEBUFFER,ot.__webglMultisampledFramebuffer),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+at,t.RENDERBUFFER,ot.__webglColorRenderbuffer[at]);let At=i.get(_[at]).__webglTexture;n.bindFramebuffer(t.FRAMEBUFFER,ot.__webglFramebuffer),t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0+at,t.TEXTURE_2D,At,0)}n.bindFramebuffer(t.DRAW_FRAMEBUFFER,ot.__webglMultisampledFramebuffer)}else if(E.depthBuffer&&E.storeMultisampledDepthBuffer===!1&&l){let _=E.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT;t.invalidateFramebuffer(t.DRAW_FRAMEBUFFER,[_])}}}function ht(E){return Math.min(s.maxSamples,E.samples)}function ie(E){let _=i.get(E);return E.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&_.__useRenderToTexture!==!1}function It(E){let _=a.render.frame;if(d.get(E)!==_)d.set(E,_),E.update()}function Nt(E,_){let{colorSpace:F,format:et,type:Z}=E;if(E.isCompressedTexture===!0||E.isVideoTexture===!0)return _;if(F!==fs&&F!==mi)if(Gt.getTransfer(F)===ne){if(et!==fn||Z!==Ye)Lt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.")}else Ct("WebGLTextures: Unsupported texture color space:",F);return _}function Ce(E){if(typeof HTMLImageElement<"u"&&E instanceof HTMLImageElement)c.width=E.naturalWidth||E.width,c.height=E.naturalHeight||E.height;else if(typeof VideoFrame<"u"&&E instanceof VideoFrame)c.width=E.displayWidth,c.height=E.displayHeight;else c.width=E.width,c.height=E.height;return c}this.allocateTextureUnit=Q,this.resetTextureUnits=J,this.getTextureUnits=_t,this.setTextureUnits=gt,this.setTexture2D=vt,this.setTexture2DArray=Tt,this.setTexture3D=wt,this.setTextureCube=yt,this.rebindTextures=sn,this.setupRenderTarget=D,this.updateRenderTargetMipmap=rn,this.updateMultisampleRenderTarget=Ee,this.setupDepthRenderbuffer=He,this.setupFrameBufferTexture=pe,this.useMultisampledRTT=ie,this.dispose=q}function d0(t,e){function n(i,s=mi){let r,a=Gt.getTransfer(s);if(i===Ye)return t.UNSIGNED_BYTE;if(i===_a)return t.UNSIGNED_SHORT_4_4_4_4;if(i===va)return t.UNSIGNED_SHORT_5_5_5_1;if(i===_c)return t.UNSIGNED_INT_5_9_9_9_REV;if(i===vc)return t.UNSIGNED_INT_10F_11F_11F_REV;if(i===gc)return t.BYTE;if(i===xc)return t.SHORT;if(i===ds)return t.UNSIGNED_SHORT;if(i===xa)return t.INT;if(i===dn)return t.UNSIGNED_INT;if(i===bn)return t.FLOAT;if(i===Ze)return t.HALF_FLOAT;if(i===yc)return t.ALPHA;if(i===Mc)return t.RGB;if(i===fn)return t.RGBA;if(i===fi)return t.DEPTH_COMPONENT;if(i===zn)return t.DEPTH_STENCIL;if(i===rr)return t.RED;if(i===ya)return t.RED_INTEGER;if(i===pi)return t.RG;if(i===Ma)return t.RG_INTEGER;if(i===Sa)return t.RGBA_INTEGER;if(i===ar||i===or||i===lr||i===cr)if(a===ne)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===ar)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===or)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===lr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===cr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===ar)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===or)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===lr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===cr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===ba||i===Ea||i===Ta||i===wa)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===ba)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Ea)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Ta)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===wa)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Aa||i===Ra||i===Ca||i===Ia||i===Pa||i===hr||i===La)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Aa||i===Ra)return a===ne?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Ca)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Ia)return r.COMPRESSED_R11_EAC;if(i===Pa)return r.COMPRESSED_SIGNED_R11_EAC;if(i===hr)return r.COMPRESSED_RG11_EAC;if(i===La)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Da||i===Na||i===Ua||i===Fa||i===Oa||i===Ba||i===za||i===Ha||i===Ga||i===Wa||i===ka||i===Va||i===Xa||i===qa)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Da)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Na)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Ua)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Fa)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Oa)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Ba)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===za)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Ha)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Ga)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Wa)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===ka)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===Va)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Xa)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===qa)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Ya||i===Za||i===Ja)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===Ya)return a===ne?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Za)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===Ja)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===$a||i===Ka||i===ur||i===Qa)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===$a)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Ka)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===ur)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===Qa)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;if(i===di)return t.UNSIGNED_INT_24_8;return t[i]!==void 0?t[i]:null}return{convert:n}}var f0=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,p0=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class Sh{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new Mr(t.texture);if(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)this.depthNear=t.depthNear,this.depthFar=t.depthFar;this.texture=n}}getMesh(t){if(this.texture!==null){if(this.mesh===null){let e=t.cameras[0].viewport,n=new Gn({vertexShader:f0,fragmentShader:p0,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new Oe(new vs(20,20),n)}}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class bh extends Hn{constructor(t,e){super();let n=this,i=null,s=1,r=null,a="local-floor",o=1,l=null,c=null,d=null,u=null,h=null,f=null,x=typeof XRWebGLBinding<"u",y=new Sh,m={},g=e.getContextAttributes(),S=null,A=null,w=[],T=[],b=new Wt,p=null,M=null,C=new Qe;C.viewport=new $t;let I=new Qe;I.viewport=new $t;let P=[C,I],G=new wo,N=null,U=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(Q){let nt=w[Q];if(nt===void 0)nt=new xs,w[Q]=nt;return nt.getTargetRaySpace()},this.getControllerGrip=function(Q){let nt=w[Q];if(nt===void 0)nt=new xs,w[Q]=nt;return nt.getGripSpace()},this.getHand=function(Q){let nt=w[Q];if(nt===void 0)nt=new xs,w[Q]=nt;return nt.getHandSpace()};function q(Q){let nt=T.indexOf(Q.inputSource);if(nt===-1)return;let vt=w[nt];if(vt!==void 0)vt.update(Q.inputSource,Q.frame,l||r),vt.dispatchEvent({type:Q.type,data:Q.inputSource})}function K(){i.removeEventListener("select",q),i.removeEventListener("selectstart",q),i.removeEventListener("selectend",q),i.removeEventListener("squeeze",q),i.removeEventListener("squeezestart",q),i.removeEventListener("squeezeend",q),i.removeEventListener("end",K),i.removeEventListener("inputsourceschange",O);for(let Q=0;Q<w.length;Q++){let nt=T[Q];if(nt===null)continue;T[Q]=null,w[Q].disconnect(nt)}N=null,U=null,y.reset();for(let Q in m)delete m[Q];if(t.setRenderTarget(S),h=null,u=null,d=null,i=null,A=null,gt.stop(),n.isPresenting=!1,t.setPixelRatio(p),t.setSize(b.width,b.height,!1),M!==null){let Q=M.camera;Q.fov=M.fov,Q.zoom=M.zoom,Q.updateProjectionMatrix(),M=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(Q){if(s=Q,n.isPresenting===!0)Lt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(Q){if(a=Q,n.isPresenting===!0)Lt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return l||r},this.setReferenceSpace=function(Q){l=Q},this.getBaseLayer=function(){return u!==null?u:h},this.getBinding=function(){if(d===null&&x)d=new XRWebGLBinding(i,e);return d},this.getFrame=function(){return f},this.getSession=function(){return i},this.setSession=async function(Q){if(i=Q,i!==null){if(S=t.getRenderTarget(),i.addEventListener("select",q),i.addEventListener("selectstart",q),i.addEventListener("selectend",q),i.addEventListener("squeeze",q),i.addEventListener("squeezestart",q),i.addEventListener("squeezeend",q),i.addEventListener("end",K),i.addEventListener("inputsourceschange",O),g.xrCompatible!==!0)await e.makeXRCompatible();if(p=t.getPixelRatio(),t.getSize(b),!(x&&("createProjectionLayer"in XRWebGLBinding.prototype))){let vt={antialias:g.antialias,alpha:!0,depth:g.depth,stencil:g.stencil,framebufferScaleFactor:s};h=new XRWebGLLayer(i,e,vt),i.updateRenderState({baseLayer:h}),t.setPixelRatio(1),t.setSize(h.framebufferWidth,h.framebufferHeight,!1),A=new Me(h.framebufferWidth,h.framebufferHeight,{format:fn,type:Ye,colorSpace:t.outputColorSpace,stencilBuffer:g.stencil,resolveDepthBuffer:h.ignoreDepthValues===!1,resolveStencilBuffer:h.ignoreDepthValues===!1,storeMultisampledDepthBuffer:h.ignoreDepthValues===!1,storeMultisampledStencilBuffer:h.ignoreDepthValues===!1})}else{let vt=null,Tt=null,wt=null;if(g.depth)wt=g.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,vt=g.stencil?zn:fi,Tt=g.stencil?di:dn;let yt={colorFormat:e.RGBA8,depthFormat:wt,scaleFactor:s};d=this.getBinding(),u=d.createProjectionLayer(yt),i.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),A=new Me(u.textureWidth,u.textureHeight,{format:fn,type:Ye,depthTexture:new pn(u.textureWidth,u.textureHeight,Tt,void 0,void 0,void 0,void 0,void 0,void 0,vt),stencilBuffer:g.stencil,colorSpace:t.outputColorSpace,samples:g.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}A.isXRRenderTarget=!0,this.setFoveation(o),l=null,r=await i.requestReferenceSpace(a),gt.setContext(i),gt.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return y.getDepthTexture()};function O(Q){for(let nt=0;nt<Q.removed.length;nt++){let vt=Q.removed[nt],Tt=T.indexOf(vt);if(Tt>=0)T[Tt]=null,w[Tt].disconnect(vt)}for(let nt=0;nt<Q.added.length;nt++){let vt=Q.added[nt],Tt=T.indexOf(vt);if(Tt===-1){for(let yt=0;yt<w.length;yt++)if(yt>=T.length){T.push(vt),Tt=yt;break}else if(T[yt]===null){T[yt]=vt,Tt=yt;break}if(Tt===-1)break}let wt=w[Tt];if(wt)wt.connect(vt)}}function tt(Q,nt){if(nt===null)Q.matrixWorld.copy(Q.matrix);else Q.matrixWorld.multiplyMatrices(nt.matrixWorld,Q.matrix);Q.matrixWorldInverse.copy(Q.matrixWorld).invert()}this.updateCamera=function(Q){if(i===null)return;let{near:nt,far:vt}=Q;if(y.texture!==null){if(y.depthNear>0)nt=y.depthNear;if(y.depthFar>0)vt=y.depthFar}if(G.near=I.near=C.near=nt,G.far=I.far=C.far=vt,N!==G.near||U!==G.far)i.updateRenderState({depthNear:G.near,depthFar:G.far}),N=G.near,U=G.far;G.layers.mask=Q.layers.mask|6,C.layers.mask=G.layers.mask&-5,I.layers.mask=G.layers.mask&-3;let Tt=Q.parent,wt=G.cameras;tt(G,Tt);for(let yt=0;yt<wt.length;yt++)tt(wt[yt],Tt);if(G.projectionMatrix.copy(C.projectionMatrix),G.projectionMatrixInverse.copy(C.projectionMatrixInverse),M===null&&Q.isPerspectiveCamera)M={camera:Q,fov:Q.fov,zoom:Q.zoom};k(Q,G,Tt)};function k(Q,nt,vt){if(vt===null)Q.matrix.copy(nt.matrixWorld);else Q.matrix.copy(vt.matrixWorld),Q.matrix.invert(),Q.matrix.multiply(nt.matrixWorld);if(Q.matrix.decompose(Q.position,Q.quaternion,Q.scale),Q.updateMatrixWorld(!0),Q.projectionMatrix.copy(nt.projectionMatrix),Q.projectionMatrixInverse.copy(nt.projectionMatrixInverse),Q.isPerspectiveCamera)Q.fov=nr*2*Math.atan(1/Q.projectionMatrix.elements[5]),Q.zoom=1}this.getCamera=function(){return G},this.getFoveation=function(){if(u===null&&h===null)return;return o},this.setFoveation=function(Q){if(o=Q,u!==null)u.fixedFoveation=Q;if(h!==null&&h.fixedFoveation!==void 0)h.fixedFoveation=Q},this.hasDepthSensing=function(){return y.texture!==null},this.getDepthSensingMesh=function(){return y.getMesh(G)},this.getCameraTexture=function(Q){return m[Q]};let J=null;function _t(Q,nt){if(c=nt.getViewerPose(l||r),f=nt,c!==null){let vt=c.views;if(h!==null)t.setRenderTargetFramebuffer(A,h.framebuffer),t.setRenderTarget(A);let Tt=!1;if(vt.length!==G.cameras.length)G.cameras.length=0,Tt=!0;for(let zt=0;zt<vt.length;zt++){let Ut=vt[zt],ae=null;if(h!==null)ae=h.getViewport(Ut);else{let fe=d.getViewSubImage(u,Ut);if(ae=fe.viewport,zt===0)t.setRenderTargetTextures(A,fe.colorTexture,fe.depthStencilTexture),t.setRenderTarget(A)}let Zt=P[zt];if(Zt===void 0)Zt=new Qe,Zt.layers.enable(zt),Zt.viewport=new $t,P[zt]=Zt;if(Zt.matrix.fromArray(Ut.transform.matrix),Zt.matrix.decompose(Zt.position,Zt.quaternion,Zt.scale),Zt.projectionMatrix.fromArray(Ut.projectionMatrix),Zt.projectionMatrixInverse.copy(Zt.projectionMatrix).invert(),Zt.viewport.set(ae.x,ae.y,ae.width,ae.height),zt===0)G.matrix.copy(Zt.matrix),G.matrix.decompose(G.position,G.quaternion,G.scale);if(Tt===!0)G.cameras.push(Zt)}let wt=i.enabledFeatures;if(wt&&wt.includes("depth-sensing")&&i.depthUsage=="gpu-optimized"&&x){d=n.getBinding();let zt=d.getDepthInformation(vt[0]);if(zt&&zt.isValid&&zt.texture)y.init(zt,i.renderState)}if(wt&&wt.includes("camera-access")&&x){t.state.unbindTexture(),d=n.getBinding();for(let zt=0;zt<vt.length;zt++){let Ut=vt[zt].camera;if(Ut){let ae=m[Ut];if(!ae)ae=new Mr,m[Ut]=ae;let Zt=d.getCameraImage(Ut);ae.sourceTexture=Zt}}}}for(let vt=0;vt<w.length;vt++){let Tt=T[vt],wt=w[vt];if(Tt!==null&&wt!==void 0)wt.update(Tt,nt,l||r)}if(J)J(Q,nt);if(nt.detectedPlanes)n.dispatchEvent({type:"planesdetected",data:nt});f=null}let gt=new ah;gt.setAnimationLoop(_t),this.setAnimationLoop=function(Q){J=Q},this.dispose=function(){}}}var m0=new Qt,Eh=new Dt;Eh.set(-1,0,0,0,1,0,0,0,1);function g0(t,e){function n(m,g){if(m.matrixAutoUpdate===!0)m.updateMatrix();g.value.copy(m.matrix)}function i(m,g){if(g.color.getRGB(m.fogColor.value,fo(t)),g.isFog)m.fogNear.value=g.near,m.fogFar.value=g.far;else if(g.isFogExp2)m.fogDensity.value=g.density}function s(m,g,S,A,w){if(g.isNodeMaterial)g.uniformsNeedUpdate=!1;else if(g.isMeshBasicMaterial)r(m,g);else if(g.isMeshLambertMaterial){if(r(m,g),g.envMap)m.envMapIntensity.value=g.envMapIntensity}else if(g.isMeshToonMaterial)r(m,g),u(m,g);else if(g.isMeshPhongMaterial){if(r(m,g),d(m,g),g.envMap)m.envMapIntensity.value=g.envMapIntensity}else if(g.isMeshStandardMaterial){if(r(m,g),h(m,g),g.isMeshPhysicalMaterial)f(m,g,w)}else if(g.isMeshMatcapMaterial)r(m,g),x(m,g);else if(g.isMeshDepthMaterial)r(m,g);else if(g.isMeshDistanceMaterial)r(m,g),y(m,g);else if(g.isMeshNormalMaterial)r(m,g);else if(g.isLineBasicMaterial){if(a(m,g),g.isLineDashedMaterial)o(m,g)}else if(g.isPointsMaterial)l(m,g,S,A);else if(g.isSpriteMaterial)c(m,g);else if(g.isShadowMaterial)m.color.value.copy(g.color),m.opacity.value=g.opacity;else if(g.isShaderMaterial)g.uniformsNeedUpdate=!1}function r(m,g){if(m.opacity.value=g.opacity,g.color)m.diffuse.value.copy(g.color);if(g.emissive)m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity);if(g.map)m.map.value=g.map,n(g.map,m.mapTransform);if(g.alphaMap)m.alphaMap.value=g.alphaMap,n(g.alphaMap,m.alphaMapTransform);if(g.bumpMap){if(m.bumpMap.value=g.bumpMap,n(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===We)m.bumpScale.value*=-1}if(g.normalMap){if(m.normalMap.value=g.normalMap,n(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===We)m.normalScale.value.negate()}if(g.displacementMap)m.displacementMap.value=g.displacementMap,n(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias;if(g.emissiveMap)m.emissiveMap.value=g.emissiveMap,n(g.emissiveMap,m.emissiveMapTransform);if(g.specularMap)m.specularMap.value=g.specularMap,n(g.specularMap,m.specularMapTransform);if(g.alphaTest>0)m.alphaTest.value=g.alphaTest;let S=e.get(g),{envMap:A,envMapRotation:w}=S;if(A){if(m.envMap.value=A,m.envMapRotation.value.setFromMatrix4(m0.makeRotationFromEuler(w)).transpose(),A.isCubeTexture&&A.isRenderTargetTexture===!1)m.envMapRotation.value.premultiply(Eh);m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio}if(g.lightMap)m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,n(g.lightMap,m.lightMapTransform);if(g.aoMap)m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,n(g.aoMap,m.aoMapTransform)}function a(m,g){if(m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map)m.map.value=g.map,n(g.map,m.mapTransform)}function o(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,S,A){if(m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*S,m.scale.value=A*0.5,g.map)m.map.value=g.map,n(g.map,m.uvTransform);if(g.alphaMap)m.alphaMap.value=g.alphaMap,n(g.alphaMap,m.alphaMapTransform);if(g.alphaTest>0)m.alphaTest.value=g.alphaTest}function c(m,g){if(m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map)m.map.value=g.map,n(g.map,m.mapTransform);if(g.alphaMap)m.alphaMap.value=g.alphaMap,n(g.alphaMap,m.alphaMapTransform);if(g.alphaTest>0)m.alphaTest.value=g.alphaTest}function d(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,0.0001)}function u(m,g){if(g.gradientMap)m.gradientMap.value=g.gradientMap}function h(m,g){if(m.metalness.value=g.metalness,g.metalnessMap)m.metalnessMap.value=g.metalnessMap,n(g.metalnessMap,m.metalnessMapTransform);if(m.roughness.value=g.roughness,g.roughnessMap)m.roughnessMap.value=g.roughnessMap,n(g.roughnessMap,m.roughnessMapTransform);if(g.envMap)m.envMapIntensity.value=g.envMapIntensity}function f(m,g,S){if(m.ior.value=g.ior,g.diffuseRoughness>0){if(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap)m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,n(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform)}if(g.sheen>0){if(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap)m.sheenColorMap.value=g.sheenColorMap,n(g.sheenColorMap,m.sheenColorMapTransform);if(g.sheenRoughnessMap)m.sheenRoughnessMap.value=g.sheenRoughnessMap,n(g.sheenRoughnessMap,m.sheenRoughnessMapTransform)}if(g.clearcoat>0){if(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap)m.clearcoatMap.value=g.clearcoatMap,n(g.clearcoatMap,m.clearcoatMapTransform);if(g.clearcoatRoughnessMap)m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,n(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform);if(g.clearcoatNormalMap){if(m.clearcoatNormalMap.value=g.clearcoatNormalMap,n(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===We)m.clearcoatNormalScale.value.negate()}}if(g.dispersion>0)m.dispersion.value=g.dispersion;if(g.retroreflectivity>0)m.retroreflectivity.value=g.retroreflectivity;if(g.iridescence>0){if(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap)m.iridescenceMap.value=g.iridescenceMap,n(g.iridescenceMap,m.iridescenceMapTransform);if(g.iridescenceThicknessMap)m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,n(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform)}if(g.transmission>0){if(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=S.texture,m.transmissionSamplerSize.value.set(S.width,S.height),g.transmissionMap)m.transmissionMap.value=g.transmissionMap,n(g.transmissionMap,m.transmissionMapTransform);if(m.thickness.value=g.thickness,g.thicknessMap)m.thicknessMap.value=g.thicknessMap,n(g.thicknessMap,m.thicknessMapTransform);m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)}if(g.anisotropy>0){if(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap)m.anisotropyMap.value=g.anisotropyMap,n(g.anisotropyMap,m.anisotropyMapTransform)}if(m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap)m.specularColorMap.value=g.specularColorMap,n(g.specularColorMap,m.specularColorMapTransform);if(g.specularIntensityMap)m.specularIntensityMap.value=g.specularIntensityMap,n(g.specularIntensityMap,m.specularIntensityMapTransform)}function x(m,g){if(g.matcap)m.matcap.value=g.matcap}function y(m,g){let S=e.get(g).light;m.referencePosition.value.setFromMatrixPosition(S.matrixWorld),m.nearDistance.value=S.shadow.camera.near,m.farDistance.value=S.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function x0(t,e,n,i){let s={},r={};function a(S,A){let w=A.program;i.uniformBlockBinding(S,w,s[S.id])}function o(S,A){let w=s[S.id];if(w===void 0)x(S),w=l(S),s[S.id]=w,S.addEventListener("dispose",m);let T=A.program;i.updateUBOMapping(S,T);let b=e.render.frame;if(r[S.id]!==b)c(S),r[S.id]=b}function l(S){let A=t.createBuffer(),{__size:w,usage:T}=S;return t.bindBuffer(t.UNIFORM_BUFFER,A),t.bufferData(t.UNIFORM_BUFFER,w,T),t.bindBuffer(t.UNIFORM_BUFFER,null),A}function c(S){let A=s[S.id],{uniforms:w,__cache:T}=S;t.bindBuffer(t.UNIFORM_BUFFER,A);for(let b=0,p=w.length;b<p;b++){let M=w[b];if(Array.isArray(M))for(let C=0,I=M.length;C<I;C++)d(M[C],b,C,T);else d(M,b,0,T)}t.bindBuffer(t.UNIFORM_BUFFER,null)}function d(S,A,w,T){if(h(S,A,w,T)===!0){let{__offset:b,value:p}=S;if(Array.isArray(p)){let M=0;for(let C=0;C<p.length;C++){let I=p[C],P=y(I,!0);u(I,S.__data,M),M+=P.storage/Float32Array.BYTES_PER_ELEMENT}}else u(p,S.__data,0);t.bufferSubData(t.UNIFORM_BUFFER,b,S.__data)}}function u(S,A,w){if(typeof S==="number"||typeof S==="boolean")A[w]=S;else if(S.isMatrix3)A[w]=S.elements[0],A[w+1]=S.elements[1],A[w+2]=S.elements[2],A[w+3]=0,A[w+4]=S.elements[3],A[w+5]=S.elements[4],A[w+6]=S.elements[5],A[w+7]=0,A[w+8]=S.elements[6],A[w+9]=S.elements[7],A[w+10]=S.elements[8],A[w+11]=0;else if(ArrayBuffer.isView(S))A.set(S.subarray(0,A.length-w),w);else S.toArray(A,w)}function h(S,A,w,T){let b=S.value,p=A+"_"+w;if(Array.isArray(b)){if(T[p]===void 0)T[p]=[];let M=T[p],C=!1;for(let I=0;I<b.length;I++)if(f(b[I],M,I)===!0)C=!0;return C}return f(b,T,p)}function f(S,A,w){if(A[w]===void 0){if(typeof S==="number"||typeof S==="boolean")A[w]=S;else if(ArrayBuffer.isView(S))A[w]=S.slice();else A[w]=S.clone();return!0}else{let T=A[w];if(typeof S==="number"||typeof S==="boolean"){if(T!==S)return A[w]=S,!0}else if(ArrayBuffer.isView(S))return!0;else if(T.equals(S)===!1)return T.copy(S),!0}return!1}function x(S){let A=S.uniforms,w=0,T=16;for(let p=0,M=A.length;p<M;p++){let C=Array.isArray(A[p])?A[p]:[A[p]];for(let I=0,P=C.length;I<P;I++){let G=C[I],N=Array.isArray(G.value)?G.value:[G.value],U=Array.isArray(A[p])||Array.isArray(G.value),q=w;for(let O=0,tt=N.length;O<tt;O++){let k=N[O],J=y(k,U),_t=w%T,gt=_t%J.boundary,Q=_t+gt;if(w+=gt,Q!==0&&T-Q<J.storage)w+=T-Q;if(O===0)q=w;w+=J.storage}let K=G.type==="int"?Int32Array:G.type==="uint"?Uint32Array:Float32Array;G.__data=new K((w-q)/Float32Array.BYTES_PER_ELEMENT),G.__offset=q}}let b=w%T;if(b>0)w+=T-b;return S.__size=w,S.__cache={},this}function y(S,A){let w={boundary:0,storage:0};if(typeof S==="number"||typeof S==="boolean")w.boundary=4,w.storage=4;else if(S.isVector2)w.boundary=8,w.storage=8;else if(S.isVector3||S.isColor)w.boundary=16,w.storage=12;else if(S.isVector4)w.boundary=16,w.storage=16;else if(S.isMatrix3)w.boundary=16,w.storage=48;else if(S.isMatrix4)w.boundary=16,w.storage=64;else if(S.isTexture)Lt("WebGLRenderer: Texture samplers can not be part of an uniforms group.");else if(ArrayBuffer.isView(S))w.boundary=16,w.storage=S.byteLength;else Lt("WebGLRenderer: Unsupported uniform value type.",S);if(A===!0)w.boundary=16,w.storage=Math.ceil(w.storage/16)*16;return w}function m(S){let A=S.target;A.removeEventListener("dispose",m),t.deleteBuffer(s[A.id]),delete s[A.id],delete r[A.id]}function g(){for(let S in s)t.deleteBuffer(s[S]);s={},r={}}return{bind:a,update:o,dispose:g}}var _0=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Tn=null;function v0(){if(Tn===null)Tn=new Ji(_0,16,16,pi,Ze),Tn.name="DFG_LUT",Tn.minFilter=ye,Tn.magFilter=ye,Tn.wrapS=ir,Tn.wrapT=ir,Tn.generateMipmaps=!1,Tn.needsUpdate=!0;return Tn}class No{constructor(t={}){let{canvas:e=Cc(),context:n=null,depth:i=!0,stencil:s=!1,alpha:r=!1,antialias:a=!1,premultipliedAlpha:o=!0,preserveDrawingBuffer:l=!1,powerPreference:c="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:u=!1,outputBufferType:h=Ye}=t;this.isWebGLRenderer=!0;let f;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");f=n.getContextAttributes().alpha}else f=r;let x=h,y=new Set([Sa,Ma,ya]),m=new Set([Ye,dn,ds,di,_a,va]),g=new Uint32Array(4),S=new Int32Array(4),A={textures:[],min:[],max:[],resolution:[],intensity:[]},w=null,T=null,b=[],p=[],M=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Sn,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let C=this,I=!1,P=null,G=null,N=null,U=null;this._outputColorSpace=bc;let q=0,K=0,O=null,tt=-1,k=null,J=new $t,_t=new $t,gt=null,Q=new kt(0),nt=0,{width:vt,height:Tt}=e,wt=1,yt=null,Yt=null,zt=new $t(0,0,vt,Tt),Ut=new $t(0,0,vt,Tt),ae=!1,Zt=new Wi,fe=new _r,ge=!1,we=!1,nn=new Qt,pe=new z,Ae=new $t,ke={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},He=!1;function sn(){return O===null?wt:1}let D=n;function rn(v,L){return e.getContext(v,L)}let te,Ee,ht,ie,It,Nt,Ce,E,_,F,et,Z,st,ot,V,Y,at,At,R,X,j,it,ut;try{let v={alpha:!0,depth:i,stencil:s,antialias:a,premultipliedAlpha:o,preserveDrawingBuffer:l,powerPreference:c,failIfMajorPerformanceCaveat:d};if("setAttribute"in e)e.setAttribute("data-engine",`three.js r${Dl}`);if(e.addEventListener("webglcontextlost",rt,!1),e.addEventListener("webglcontextrestored",Ft,!1),e.addEventListener("webglcontextcreationerror",Et,!1),D===null){if(D=rn("webgl2",v),D===null)if(rn("webgl2"))throw Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.");else throw Error("THREE.WebGLRenderer: Error creating WebGL context.")}pt()}catch(v){throw e.removeEventListener("webglcontextlost",rt,!1),e.removeEventListener("webglcontextrestored",Ft,!1),e.removeEventListener("webglcontextcreationerror",Et,!1),Ct("WebGLRenderer: "+v.message),v}function pt(){if(te=new Ip(D),te.init(),j=new d0(D,te),Ee=new vp(D,te,t,j),ht=new h0(D,te),Ee.reversedDepthBuffer&&u)ht.buffers.depth.setReversed(!0);G=D.createFramebuffer(),N=D.createFramebuffer(),U=D.createFramebuffer(),ie=new Dp(D),It=new $m,Nt=new u0(D,te,ht,It,Ee,j,ie),Ce=new Cp(C),E=new Pu(D),it=new xp(D,E),_=new Pp(D,E,ie,it),F=new Up(D,_,E,it,ie),At=new Np(D,Ee,Nt),V=new yp(It),et=new Jm(C,Ce,te,Ee,it,V),Z=new g0(C,It),st=new Qm,ot=new s0(te),at=new gp(C,Ce,ht,F,f,o),Y=new c0(C,F,Ee),ut=new x0(D,ie,Ee,ht),R=new _p(D,te,ie),X=new Lp(D,te,ie),ie.programs=et.programs,C.capabilities=Ee,C.extensions=te,C.properties=It,C.renderLists=st,C.shadowMap=Y,C.state=ht,C.info=ie}if(x!==Ye)M=new Op(x,e.width,e.height,a,i,s);let xt=new bh(C,D);this.xr=xt,this.getContext=function(){return D},this.getContextAttributes=function(){return D.getContextAttributes()},this.forceContextLoss=function(){let v=te.get("WEBGL_lose_context");if(v)v.loseContext()},this.forceContextRestore=function(){let v=te.get("WEBGL_lose_context");if(v)v.restoreContext()},this.getPixelRatio=function(){return wt},this.setPixelRatio=function(v){if(v===void 0||v===wt)return;wt=v,this.setSize(vt,Tt,!1)},this.getSize=function(v){return v.set(vt,Tt)},this.setSize=function(v,L,W=!0){if(xt.isPresenting){Lt("WebGLRenderer: Can't change size while VR device is presenting.");return}if(vt=v,Tt=L,e.width=Math.floor(v*wt),e.height=Math.floor(L*wt),W===!0)e.style.width=v+"px",e.style.height=L+"px";if(M!==null)M.setSize(e.width,e.height);this.setViewport(0,0,v,L)},this.getDrawingBufferSize=function(v){return v.set(vt*wt,Tt*wt).floor()},this.setDrawingBufferSize=function(v,L,W){if(vt=v,Tt=L,wt=W,e.width=Math.floor(v*W),e.height=Math.floor(L*W),M!==null)M.setSize(e.width,e.height);this.setViewport(0,0,v,L)},this.setEffects=function(v){if(x===Ye){Ct("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(v){for(let L=0;L<v.length;L++)if(v[L].isOutputPass===!0){Lt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}M.setEffects(v||[])},this.getCurrentViewport=function(v){return v.copy(J)},this.getViewport=function(v){return v.copy(zt)},this.setViewport=function(v,L,W,B){if(v.isVector4)zt.set(v.x,v.y,v.z,v.w);else zt.set(v,L,W,B);ht.viewport(J.copy(zt).multiplyScalar(sn()).round())},this.getScissor=function(v){return v.copy(Ut)},this.setScissor=function(v,L,W,B){if(v.isVector4)Ut.set(v.x,v.y,v.z,v.w);else Ut.set(v,L,W,B);ht.scissor(_t.copy(Ut).multiplyScalar(sn()).round())},this.getScissorTest=function(){return ae},this.setScissorTest=function(v){ht.setScissorTest(ae=v)},this.setOpaqueSort=function(v){yt=v},this.setTransparentSort=function(v){Yt=v},this.getClearColor=function(v){return v.copy(at.getClearColor())},this.setClearColor=function(){at.setClearColor(...arguments)},this.getClearAlpha=function(){return at.getClearAlpha()},this.setClearAlpha=function(){at.setClearAlpha(...arguments)},this.clear=function(v=!0,L=!0,W=!0){let B=0;if(v){let H=!1;if(O!==null){let lt=O.texture.format;H=y.has(lt)}if(H){let lt=O.texture.type,Mt=m.has(lt),ct=at.getClearColor(),mt=at.getClearAlpha(),{r:Rt,g:Pt,b:Vt}=ct;if(Mt)g[0]=Rt,g[1]=Pt,g[2]=Vt,g[3]=mt,D.clearBufferuiv(D.COLOR,0,g);else S[0]=Rt,S[1]=Pt,S[2]=Vt,S[3]=mt,D.clearBufferiv(D.COLOR,0,S)}else B|=D.COLOR_BUFFER_BIT}if(L)B|=D.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0);if(W)B|=D.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295);if(B!==0)D.clear(B)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(v){v.setRenderer(this),P=v},this.dispose=function(){if(e.removeEventListener("webglcontextlost",rt,!1),e.removeEventListener("webglcontextrestored",Ft,!1),e.removeEventListener("webglcontextcreationerror",Et,!1),M!==null)M.dispose();at.dispose(),st.dispose(),ot.dispose(),Nt.dispose(),It.dispose(),Ce.dispose(),F.dispose(),_.dispose(),it.dispose(),ut.dispose(),et.dispose(),xt.dispose(),xt.removeEventListener("sessionstart",jo),xt.removeEventListener("sessionend",tl),ni.stop()};function rt(v){v.preventDefault(),ro("WebGLRenderer: Context Lost."),I=!0}function Ft(){ro("WebGLRenderer: Context Restored."),I=!1;let v=ie.autoReset,L=Y.enabled,W=Y.autoUpdate,B=Y.needsUpdate,H=Y.type;pt(),ie.autoReset=v,Y.enabled=L,Y.autoUpdate=W,Y.needsUpdate=B,Y.type=H}function Et(v){Ct("WebGLRenderer: A WebGL context could not be created. Reason: ",v.statusMessage)}function dt(v){let L=v.target;L.removeEventListener("dispose",dt),Bt(L)}function Bt(v){xe(v),It.remove(v)}function xe(v){let L=It.get(v).programs;if(L!==void 0){if(L.forEach(function(W){et.releaseProgram(W)}),v.isShaderMaterial||v.isNodeMaterial)et.releaseShaderCache(v)}}this.renderBufferDirect=function(v,L,W,B,H,lt){if(L===null)L=ke;let Mt=H.isMesh&&H.matrixWorld.determinantAffine()<0,ct=zh(v,L,W,B,H);ht.setMaterial(B,Mt);let mt=W.index,Rt=1;if(B.wireframe===!0){if(mt=_.getWireframeAttribute(W),mt===void 0)return;Rt=2}let Pt=W.drawRange,Vt=W.attributes.position,bt=Pt.start*Rt,Ht=(Pt.start+Pt.count)*Rt;if(lt!==null)bt=Math.max(bt,lt.start*Rt),Ht=Math.min(Ht,(lt.start+lt.count)*Rt);if(mt!==null)bt=Math.max(bt,0),Ht=Math.min(Ht,mt.count);else if(Vt!==void 0&&Vt!==null)bt=Math.max(bt,0),Ht=Math.min(Ht,Vt.count);let ue=Ht-bt;if(ue<0||ue===1/0)return;it.setup(H,B,ct,W,mt);let se,ee=R;if(mt!==null)se=E.get(mt),ee=X,ee.setIndex(se);if(H.isMesh)if(B.wireframe===!0)ht.setLineWidth(B.wireframeLinewidth*sn()),ee.setMode(D.LINES);else ee.setMode(D.TRIANGLES);else if(H.isLine){let Ie=B.linewidth;if(Ie===void 0)Ie=1;if(ht.setLineWidth(Ie*sn()),H.isLineSegments)ee.setMode(D.LINES);else if(H.isLineLoop)ee.setMode(D.LINE_LOOP);else ee.setMode(D.LINE_STRIP)}else if(H.isPoints)ee.setMode(D.POINTS);else if(H.isSprite)ee.setMode(D.TRIANGLES);if(H.isBatchedMesh)if(!te.get("WEBGL_multi_draw")){let{_multiDrawStarts:Ie,_multiDrawCounts:St,_multiDrawCount:Ge}=H,Jt=mt?E.get(mt).bytesPerElement:1,ii=It.get(B).currentProgram.getUniforms();for(let Pe=0;Pe<Ge;Pe++)ii.setValue(D,"_gl_DrawID",Pe),ee.render(Ie[Pe]/Jt,St[Pe])}else ee.renderMultiDraw(H._multiDrawStarts,H._multiDrawCounts,H._multiDrawCount);else if(H.isInstancedMesh)ee.renderInstances(bt,ue,H.count);else if(W.isInstancedBufferGeometry){let Ie=W._maxInstanceCount!==void 0?W._maxInstanceCount:1/0,St=Math.min(W.instanceCount,Ie);ee.renderInstances(bt,ue,St)}else ee.render(bt,ue)};function $e(v,L,W,B){if(P!==null&&v.isNodeMaterial)P.setObject(B,v);if(ge===!0)V.setState(v,W,!1);if(v.transparent===!0&&v.side===qe&&v.forceSinglePass===!1)v.side=We,v.needsUpdate=!0,ns(v,L,B),v.side=Vi,v.needsUpdate=!0,ns(v,L,B),v.side=qe;else ns(v,L,B)}this.compile=function(v,L,W=null){if(W===null)W=v;if(P!==null)P.renderStart(v,L,W);if(T=ot.get(W),T.init(L),p.push(T),W.traverseVisible(function(H){if(H.isLight&&H.layers.test(L.layers)){if(T.pushLight(H),H.castShadow)T.pushShadow(H)}}),v!==W)v.traverseVisible(function(H){if(H.isLight&&H.layers.test(L.layers)){if(T.pushLight(H),H.castShadow)T.pushShadow(H)}});if(T.setupLights(),P!==null)P.updateLights(T.state.lightsArray);if(we=this.localClippingEnabled,ge=V.init(this.clippingPlanes,we),ge===!0)V.setGlobalState(this.clippingPlanes,L);if(P!==null)Y.render(T.state.shadowsArray,W,L);let B=new Set;if(v.traverse(function(H){if(!(H.isMesh||H.isPoints||H.isLine||H.isSprite))return;let lt=H.material;if(lt)if(Array.isArray(lt))for(let Mt=0;Mt<lt.length;Mt++){let ct=lt[Mt];$e(ct,W,L,H),B.add(ct)}else $e(lt,W,L,H),B.add(lt)}),T=p.pop(),P!==null)P.renderEnd();return B},this.compileAsync=function(v,L,W=null){let B=this.compile(v,L,W);return new Promise((H)=>{function lt(){if(B.forEach(function(Mt){let mt=It.get(Mt).currentProgram;if(mt===void 0||mt.isReady())B.delete(Mt)}),B.size===0){H(v);return}setTimeout(lt,10)}if(te.get("KHR_parallel_shader_compile")!==null)lt();else setTimeout(lt,10)})};let Dr=null;function Oh(v){if(Dr)Dr(v)}function jo(){ni.stop()}function tl(){ni.start()}let ni=new ah;if(ni.setAnimationLoop(Oh),typeof self<"u")ni.setContext(self);this.setAnimationLoop=function(v){Dr=v,xt.setAnimationLoop(v),v===null?ni.stop():ni.start()},xt.addEventListener("sessionstart",jo),xt.addEventListener("sessionend",tl),this.render=function(v,L){if(L!==void 0&&L.isCamera!==!0){Ct("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(I===!0)return;if(P!==null)P.renderStart(v,L);let W=xt.enabled===!0&&xt.isPresenting===!0,B=M!==null&&(O===null||W)&&M.begin(C,O);if(v.matrixWorldAutoUpdate===!0)v.updateMatrixWorld();if(L.parent===null&&L.matrixWorldAutoUpdate===!0)L.updateMatrixWorld();if(xt.enabled===!0&&xt.isPresenting===!0&&(M===null||M.isCompositing()===!1)){if(xt.cameraAutoUpdate===!0)xt.updateCamera(L);L=xt.getCamera()}if(v.isScene===!0)v.onBeforeRender(C,v,L,O);if(T=ot.get(v,p.length),T.init(L),T.state.textureUnits=Nt.getTextureUnits(),p.push(T),nn.multiplyMatrices(L.projectionMatrix,L.matrixWorldInverse),L.isArrayCamera)fe.setFromArrayCamera(L);else Zt.setFromProjectionMatrix(nn,so,L.reversedDepth);if(we=this.localClippingEnabled,ge=V.init(this.clippingPlanes,we),w=st.get(v,b.length),w.init(),b.push(w),this.info.render.frame++,xt.enabled===!0&&xt.isPresenting===!0){let Mt=C.xr.getDepthSensingMesh();if(Mt!==null)Nr(Mt,L,-1/0,C.sortObjects)}if(Nr(v,L,0,C.sortObjects),w.finish(),P!==null)P.updateLights(T.state.lightsArray);if(C.sortObjects===!0)w.sort(yt,Yt);if(He=xt.enabled===!1||xt.isPresenting===!1||xt.hasDepthSensing()===!1,He)at.addToRenderList(w,v);if(this.info.autoReset===!0)this.info.reset();if(ge===!0)V.beginShadows();let H=T.state.shadowsArray;if(Y.render(H,v,L),ge===!0)V.endShadows();if((B&&M.hasRenderPass())===!1){let Mt=w.opaque,ct=w.transmissive;if(T.setupLights(),L.isArrayCamera){let mt=L.cameras;if(ct.length>0)for(let Rt=0,Pt=mt.length;Rt<Pt;Rt++){let Vt=mt[Rt];nl(Mt,ct,v,Vt)}if(He)at.render(v);for(let Rt=0,Pt=mt.length;Rt<Pt;Rt++){let Vt=mt[Rt];el(w,v,Vt,Vt.viewport)}}else{if(ct.length>0)nl(Mt,ct,v,L);if(He)at.render(v);el(w,v,L)}}if(O!==null&&K===0)Nt.updateMultisampleRenderTarget(O),Nt.updateRenderTargetMipmap(O);if(B)M.end(C);if(v.isScene===!0)v.onAfterRender(C,v,L);if(it.resetDefaultState(),tt=-1,k=null,p.pop(),p.length>0){if(T=p[p.length-1],Nt.setTextureUnits(T.state.textureUnits),ge===!0)V.setGlobalState(C.clippingPlanes,T.state.camera)}else T=null;if(b.pop(),b.length>0)w=b[b.length-1];else w=null;if(P!==null)P.renderEnd()};function Nr(v,L,W,B){if(v.visible===!1)return;if(v.layers.test(L.layers)){if(v.isGroup)W=v.renderOrder;else if(v.isLOD){if(v.autoUpdate===!0)v.update(L)}else if(v.isLight){if(T.pushLight(v),v.castShadow)T.pushShadow(v)}else if(v.isSprite){let Mt=L.isArrayCamera?fe:Zt;if(!v.frustumCulled||v.intersectsFrustum(Mt)){if(B)Ae.setFromMatrixPosition(v.matrixWorld).applyMatrix4(nn);let ct=F.update(v),mt=v.material;if(mt.visible)w.push(v,ct,mt,W,Ae.z,null,L)}}else if(v.isMesh||v.isLine||v.isPoints){let Mt=L.isArrayCamera?fe:Zt;if(!v.frustumCulled||v.intersectsFrustum(Mt)){let ct=F.update(v),mt=v.material;if(B){if(v.boundingSphere!==void 0){if(v.boundingSphere===null)v.computeBoundingSphere();Ae.copy(v.boundingSphere.center)}else{if(ct.boundingSphere===null)ct.computeBoundingSphere();Ae.copy(ct.boundingSphere.center)}Ae.applyMatrix4(v.matrixWorld).applyMatrix4(nn)}if(Array.isArray(mt)){let Rt=ct.groups;for(let Pt=0,Vt=Rt.length;Pt<Vt;Pt++){let bt=Rt[Pt],Ht=mt[bt.materialIndex];if(Ht&&Ht.visible)w.push(v,ct,Ht,W,Ae.z,bt,L)}}else if(mt.visible)w.push(v,ct,mt,W,Ae.z,null,L)}}}let lt=v.children;for(let Mt=0,ct=lt.length;Mt<ct;Mt++)Nr(lt[Mt],L,W,B)}function el(v,L,W,B){let{opaque:H,transmissive:lt,transparent:Mt}=v;if(T.setupLightsView(W),ge===!0)V.setGlobalState(C.clippingPlanes,W);if(B)ht.viewport(J.copy(B));if(H.length>0)Cs(H,L,W);if(lt.length>0)Cs(lt,L,W);if(Mt.length>0)Cs(Mt,L,W);ht.buffers.depth.setTest(!0),ht.buffers.depth.setMask(!0),ht.buffers.color.setMask(!0),ht.setPolygonOffset(!1)}function nl(v,L,W,B){if((W.isScene===!0?W.overrideMaterial:null)!==null)return;if(T.state.transmissionRenderTarget[B.id]===void 0){let bt=te.has("EXT_color_buffer_half_float")||te.has("EXT_color_buffer_float");T.state.transmissionRenderTarget[B.id]=new Me(1,1,{generateMipmaps:!0,type:bt?Ze:Ye,minFilter:qi,samples:Math.max(4,Ee.samples),stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Gt.workingColorSpace})}let lt=T.state.transmissionRenderTarget[B.id],Mt=B.viewport||J;lt.setSize(Mt.z*C.transmissionResolutionScale,Mt.w*C.transmissionResolutionScale);let ct=C.getRenderTarget(),mt=C.getActiveCubeFace(),Rt=C.getActiveMipmapLevel();if(C.setRenderTarget(lt),C.getClearColor(Q),nt=C.getClearAlpha(),nt<1)C.setClearColor(16777215,0.5);if(C.clear(),He)at.render(W);let Pt=C.toneMapping;C.toneMapping=Sn;let Vt=B.viewport;if(B.viewport!==void 0)B.viewport=void 0;if(T.setupLightsView(B),ge===!0)V.setGlobalState(C.clippingPlanes,B);if(Cs(v,W,B),Nt.updateMultisampleRenderTarget(lt),Nt.updateRenderTargetMipmap(lt),te.has("WEBGL_multisampled_render_to_texture")===!1){let bt=!1;for(let Ht=0,ue=L.length;Ht<ue;Ht++){let se=L[Ht],{object:ee,geometry:Ie,material:St,group:Ge}=se;if(St.side===qe&&ee.layers.test(B.layers)){let Jt=St.side;St.side=We,St.needsUpdate=!0,il(ee,W,B,Ie,St,Ge),St.side=Jt,St.needsUpdate=!0,bt=!0}}if(bt===!0)Nt.updateMultisampleRenderTarget(lt),Nt.updateRenderTargetMipmap(lt)}if(C.setRenderTarget(ct,mt,Rt),C.setClearColor(Q,nt),Vt!==void 0)B.viewport=Vt;C.toneMapping=Pt}function Cs(v,L,W){let B=L.isScene===!0?L.overrideMaterial:null;for(let H=0,lt=v.length;H<lt;H++){let Mt=v[H],{object:ct,geometry:mt,group:Rt}=Mt,Pt=Mt.material;if(Pt.allowOverride===!0&&B!==null)Pt=B;if(ct.layers.test(W.layers))il(ct,L,W,mt,Pt,Rt)}}function il(v,L,W,B,H,lt){if(P!==null&&H.isNodeMaterial)P.setObject(v,H);if(v.onBeforeRender(C,L,W,B,H,lt),v.modelViewMatrix.multiplyMatrices(W.matrixWorldInverse,v.matrixWorld),v.normalMatrix.getNormalMatrix(v.modelViewMatrix),H.onBeforeRender(C,L,W,B,v,lt),H.transparent===!0&&H.side===qe&&H.forceSinglePass===!1)H.side=We,H.needsUpdate=!0,C.renderBufferDirect(W,L,B,H,v,lt),H.side=Vi,H.needsUpdate=!0,C.renderBufferDirect(W,L,B,H,v,lt),H.side=qe;else C.renderBufferDirect(W,L,B,H,v,lt);v.onAfterRender(C,L,W,B,H,lt)}function sl(v){let L=0;for(let W of v)if(W.texture!==null)L++;return L}function ns(v,L,W){if(L.isScene!==!0)L=ke;let B=It.get(v),H=T.state.lights,lt=T.state.shadowsArray,Mt=H.state.version,ct=et.getParameters(v,H.state,lt,L,W,T.state.lightProbeGridArray),mt=et.getProgramCacheKey(ct),Rt=B.programs;B.environment=v.isMeshStandardMaterial||v.isMeshLambertMaterial||v.isMeshPhongMaterial?L.environment:null,B.fog=L.fog;let Pt=v.isMeshStandardMaterial||v.isMeshLambertMaterial&&!v.envMap||v.isMeshPhongMaterial&&!v.envMap;if(B.envMap=Ce.get(v.envMap||B.environment,Pt),B.envMapRotation=B.environment!==null&&v.envMap===null?L.environmentRotation:v.envMapRotation,Rt===void 0)v.addEventListener("dispose",dt),Rt=new Map,B.programs=Rt,B.programVariants=new Map;let Vt=Rt.get(mt);if(Vt!==void 0){if(B.currentProgram===Vt&&B.lightsStateVersion===Mt)return al(v,ct),Vt}else{if(ct.uniforms=et.getUniforms(v),P!==null&&v.isNodeMaterial)P.build(v,W,ct);v.onBeforeCompile(ct,C),Vt=et.acquireProgram(ct,mt),Rt.set(mt,Vt),B.uniforms=ct.uniforms}let bt=B.uniforms;if(!v.isShaderMaterial&&!v.isRawShaderMaterial||v.clipping===!0)bt.clippingPlanes=V.uniform;if(al(v,ct),B.needsLights=Gh(v),B.lightsStateVersion=Mt,B.needsLights)bt.ambientLightColor.value=H.state.ambient,bt.sunLights.value=H.state.sun,bt.sunLightShadows.value=H.state.sunShadow,bt.directionalLights.value=H.state.directional,bt.directionalLightShadows.value=H.state.directionalShadow,bt.spotLights.value=H.state.spot,bt.spotLightShadows.value=H.state.spotShadow,bt.rectAreaLights.value=H.state.rectArea,bt.ltc_1.value=H.state.rectAreaLTC1,bt.ltc_2.value=H.state.rectAreaLTC2,bt.pointLights.value=H.state.point,bt.pointLightShadows.value=H.state.pointShadow,bt.hemisphereLights.value=H.state.hemi,bt.sunShadowMatrix.value=H.state.sunShadowMatrix,bt.sunShadowCascade.value=H.state.sunShadowCascade,bt.directionalShadowMatrix.value=H.state.directionalShadowMatrix,bt.spotLightMatrix.value=H.state.spotLightMatrix,bt.spotLightMap.value=H.state.spotLightMap,bt.pointShadowMatrix.value=H.state.pointShadowMatrix;return B.numLightProbeGrids=sl(T.state.lightProbeGridArray),B.currentProgram=Vt,B.uniformsList=null,Vt}function Bh(v,L,W,B,H){let lt=It.get(v),Mt=lt.currentProgram.id+","+B+","+H,ct=lt.programVariants.get(Mt);if(ct===void 0)ct=ns(v,L,W),lt.programVariants.set(Mt,ct);else lt.currentProgram=ct,lt.uniformsList=null,lt.outputColorSpace=B,lt.toneMapping=H;return ct}function rl(v){if(v.uniformsList===null){let L=v.currentProgram.getUniforms();v.uniformsList=Ts.seqWithValue(L.seq,v.uniforms)}return v.uniformsList}function al(v,L){let W=It.get(v);W.outputColorSpace=L.outputColorSpace,W.batching=L.batching,W.batchingColor=L.batchingColor,W.instancing=L.instancing,W.instancingColor=L.instancingColor,W.instancingMorph=L.instancingMorph,W.skinning=L.skinning,W.morphTargets=L.morphTargets,W.morphNormals=L.morphNormals,W.morphColors=L.morphColors,W.morphTargetsCount=L.morphTargetsCount,W.numClippingPlanes=L.numClippingPlanes,W.numIntersection=L.numClipIntersection,W.vertexAlphas=L.vertexAlphas,W.vertexTangents=L.vertexTangents,W.toneMapping=L.toneMapping}function zh(v,L,W,B,H){if(L.isScene!==!0)L=ke;Nt.resetTextureUnits();let lt=L.fog,Mt=B.isMeshStandardMaterial||B.isMeshLambertMaterial||B.isMeshPhongMaterial?L.environment:null,ct=O===null?C.outputColorSpace:O.isXRRenderTarget===!0?O.texture.colorSpace:Gt.workingColorSpace,mt=B.isMeshStandardMaterial||B.isMeshLambertMaterial&&!B.envMap||B.isMeshPhongMaterial&&!B.envMap,Rt=Ce.get(B.envMap||Mt,mt),Pt=B.vertexColors===!0&&!!W.attributes.color&&W.attributes.color.itemSize===4,Vt=!!W.attributes.tangent&&(!!B.normalMap||B.anisotropy>0),bt=!!W.morphAttributes.position,Ht=!!W.morphAttributes.normal,ue=!!W.morphAttributes.color,se=Sn;if(B.toneMapped){if(O===null||O.isXRRenderTarget===!0)se=C.toneMapping}let ee=W.morphAttributes.position||W.morphAttributes.normal||W.morphAttributes.color,Ie=ee!==void 0?ee.length:0,St=It.get(B),Ge=T.state.lights;if(ge===!0){if(we===!0||v!==k){let oe=v===k&&B.id===tt;V.setState(B,v,oe)}}let Jt=!1,ii=!1;if(B.version===St.__version){if(St.needsLights&&St.lightsStateVersion!==Ge.state.version)Jt=!0;else if(H.isBatchedMesh&&St.batching===!1)Jt=!0;else if(!H.isBatchedMesh&&St.batching===!0)Jt=!0;else if(H.isBatchedMesh&&St.batchingColor===!0&&H._colorsTexture===null)Jt=!0;else if(H.isBatchedMesh&&St.batchingColor===!1&&H._colorsTexture!==null)Jt=!0;else if(H.isInstancedMesh&&St.instancing===!1)Jt=!0;else if(!H.isInstancedMesh&&St.instancing===!0)Jt=!0;else if(H.isSkinnedMesh&&St.skinning===!1)Jt=!0;else if(!H.isSkinnedMesh&&St.skinning===!0)Jt=!0;else if(H.isInstancedMesh&&St.instancingColor===!0&&H.instanceColor===null)Jt=!0;else if(H.isInstancedMesh&&St.instancingColor===!1&&H.instanceColor!==null)Jt=!0;else if(H.isInstancedMesh&&St.instancingMorph===!0&&H.morphTexture===null)Jt=!0;else if(H.isInstancedMesh&&St.instancingMorph===!1&&H.morphTexture!==null)Jt=!0;else if(St.envMap!==Rt)Jt=!0;else if(B.fog===!0&&St.fog!==lt)Jt=!0;else if(St.numClippingPlanes!==void 0&&(St.numClippingPlanes!==V.numPlanes||St.numIntersection!==V.numIntersection))Jt=!0;else if(St.vertexAlphas!==Pt)Jt=!0;else if(St.vertexTangents!==Vt)Jt=!0;else if(St.morphTargets!==bt)Jt=!0;else if(St.morphNormals!==Ht)Jt=!0;else if(St.morphColors!==ue)Jt=!0;else if(St.morphTargetsCount!==Ie)Jt=!0;else if(St.numLightProbeGrids!==sl(T.state.lightProbeGridArray))Jt=!0;else if(St.outputColorSpace!==ct||St.toneMapping!==se)ii=!0}else Jt=!0,St.__version=B.version;let Pe=St.currentProgram;if(Jt===!0||ii===!0){if(Pe=ii===!0?Bh(B,L,H,ct,se):ns(B,L,H),P&&B.isNodeMaterial)P.onUpdateProgram(B,Pe,St)}let Is=!1,Vn=!1,si=!1,qt=Pe.getUniforms(),Te=St.uniforms;if(ht.useProgram(Pe.program))Is=!0,Vn=!0,si=!0;if(B.id!==tt)tt=B.id,Vn=!0;if(Is||k!==v){if(ht.buffers.depth.getReversed()&&v.reversedDepth!==!0)v._reversedDepth=!0,v.updateProjectionMatrix();qt.setValue(D,"projectionMatrix",v.projectionMatrix),qt.setValue(D,"viewMatrix",v.matrixWorldInverse);let ve=qt.map.cameraPosition;if(ve!==void 0)ve.setValue(D,pe.setFromMatrixPosition(v.matrixWorld));if(Ee.logarithmicDepthBuffer)qt.setValue(D,"logDepthBufFC",2/(Math.log(v.far+1)/Math.LN2));if(B.isMeshPhongMaterial||B.isMeshToonMaterial||B.isMeshLambertMaterial||B.isMeshBasicMaterial||B.isMeshStandardMaterial||B.isShaderMaterial)qt.setValue(D,"isOrthographic",v.isOrthographicCamera===!0);if(k!==v)k=v,Vn=!0,si=!0}if(St.needsLights){if(Ge.state.sunShadowMap.length>0)qt.setValue(D,"sunShadowMap",Ge.state.sunShadowMap,Nt);if(Ge.state.directionalShadowMap.length>0)qt.setValue(D,"directionalShadowMap",Ge.state.directionalShadowMap,Nt);if(Ge.state.spotShadowMap.length>0)qt.setValue(D,"spotShadowMap",Ge.state.spotShadowMap,Nt);if(Ge.state.pointShadowMap.length>0)qt.setValue(D,"pointShadowMap",Ge.state.pointShadowMap,Nt)}if(H.isSkinnedMesh){qt.setOptional(D,H,"bindMatrix"),qt.setOptional(D,H,"bindMatrixInverse");let oe=H.skeleton;if(oe){if(oe.boneTexture===null)oe.computeBoneTexture();qt.setValue(D,"boneTexture",oe.boneTexture,Nt)}}if(H.isBatchedMesh){if(qt.setOptional(D,H,"batchingTexture"),qt.setValue(D,"batchingTexture",H._matricesTexture,Nt),qt.setOptional(D,H,"batchingIdTexture"),qt.setValue(D,"batchingIdTexture",H._indirectTexture,Nt),qt.setOptional(D,H,"batchingColorTexture"),H._colorsTexture!==null)qt.setValue(D,"batchingColorTexture",H._colorsTexture,Nt)}let an=W.morphAttributes;if(an.position!==void 0||an.normal!==void 0||an.color!==void 0)At.update(H,W,Pe);if(Vn||St.receiveShadow!==H.receiveShadow)St.receiveShadow=H.receiveShadow,qt.setValue(D,"receiveShadow",H.receiveShadow);if((B.isMeshStandardMaterial||B.isMeshLambertMaterial||B.isMeshPhongMaterial)&&B.envMap===null&&L.environment!==null)Te.envMapIntensity.value=L.environmentIntensity;if(Te.dfgLUT!==void 0)Te.dfgLUT.value=v0();if(Vn){if(qt.setValue(D,"toneMappingExposure",C.toneMappingExposure),St.needsLights)Hh(Te,si);if(lt&&B.fog===!0)Z.refreshFogUniforms(Te,lt);if(Z.refreshMaterialUniforms(Te,B,wt,Tt,T.state.transmissionRenderTarget[v.id]),St.needsLights&&St.numLightProbeGrids>0){let oe=A,ve=0;for(let gn of T.state.lightProbeGridArray){if(gn.texture===null)continue;oe.textures[ve]=gn.texture,oe.min[ve]=gn.boundingBox.min,oe.max[ve]=gn.boundingBox.max,oe.resolution[ve]=gn.resolution,oe.intensity[ve]=gn.intensity,ve++}for(let gn in oe)oe[gn].length=ve;Te.probesSH.value=oe.textures,Te.probesMin.value=oe.min,Te.probesMax.value=oe.max,Te.probesResolution.value=oe.resolution,Te.probesIntensity.value=oe.intensity}Ts.upload(D,rl(St),Te,Nt)}if(B.isShaderMaterial&&B.uniformsNeedUpdate===!0)Ts.upload(D,rl(St),Te,Nt),B.uniformsNeedUpdate=!1;if(B.isSpriteMaterial)qt.setValue(D,"center",H.center);if(qt.setValue(D,"modelViewMatrix",H.modelViewMatrix),qt.setValue(D,"normalMatrix",H.normalMatrix),qt.setValue(D,"modelMatrix",H.matrixWorld),B.uniformsGroups!==void 0){let oe=B.uniformsGroups;for(let ve=0,gn=oe.length;ve<gn;ve++){let ll=oe[ve];ut.update(ll,Pe),ut.bind(ll,Pe)}}return Pe}function Hh(v,L){v.ambientLightColor.needsUpdate=L,v.sunLights.needsUpdate=L,v.sunLightShadows.needsUpdate=L,v.directionalLights.needsUpdate=L,v.directionalLightShadows.needsUpdate=L,v.pointLights.needsUpdate=L,v.pointLightShadows.needsUpdate=L,v.spotLights.needsUpdate=L,v.spotLightShadows.needsUpdate=L,v.rectAreaLights.needsUpdate=L,v.hemisphereLights.needsUpdate=L}function Gh(v){return v.isMeshLambertMaterial||v.isMeshToonMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isShadowMaterial||v.isShaderMaterial&&v.lights===!0}this.getActiveCubeFace=function(){return q},this.getActiveMipmapLevel=function(){return K},this.getRenderTarget=function(){return O},this.setRenderTargetTextures=function(v,L,W){let B=It.get(v);if(B.__autoAllocateDepthBuffer=v.resolveDepthBuffer===!1,B.__autoAllocateDepthBuffer===!1)B.__useRenderToTexture=!1;It.get(v.texture).__webglTexture=L,It.get(v.depthTexture).__webglTexture=B.__autoAllocateDepthBuffer?void 0:W,B.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(v,L){let W=It.get(v);W.__webglFramebuffer=L,W.__useDefaultFramebuffer=L===void 0},this.setRenderTarget=function(v,L=0,W=0){O=v,q=L,K=W;let B=null,H=!1,lt=!1;if(v){let ct=It.get(v);if(ct.__useDefaultFramebuffer!==void 0){ht.bindFramebuffer(D.FRAMEBUFFER,ct.__webglFramebuffer),J.copy(v.viewport),_t.copy(v.scissor),gt=v.scissorTest,ht.viewport(J),ht.scissor(_t),ht.setScissorTest(gt),tt=-1;return}else if(ct.__webglFramebuffer===void 0)Nt.setupRenderTarget(v);else if(ct.__hasExternalTextures)Nt.rebindTextures(v,It.get(v.texture).__webglTexture,It.get(v.depthTexture).__webglTexture);else if(v.depthBuffer){let Pt=v.depthTexture;if(ct.__boundDepthTexture!==Pt){if(Pt!==null&&It.has(Pt)&&(v.width!==Pt.image.width||v.height!==Pt.image.height))throw Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Nt.setupDepthRenderbuffer(v)}}let mt=v.texture;if(mt.isData3DTexture||mt.isDataArrayTexture||mt.isCompressedArrayTexture)lt=!0;let Rt=It.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget){if(Array.isArray(Rt[L]))B=Rt[L][W];else B=Rt[L];H=!0}else if(v.samples>0&&Nt.useMultisampledRTT(v)===!1)B=It.get(v).__webglMultisampledFramebuffer;else if(Array.isArray(Rt))B=Rt[W];else B=Rt;J.copy(v.viewport),_t.copy(v.scissor),gt=v.scissorTest}else J.copy(zt).multiplyScalar(wt).round(),_t.copy(Ut).multiplyScalar(wt).round(),gt=ae;if(W!==0)B=G;if(ht.bindFramebuffer(D.FRAMEBUFFER,B))ht.drawBuffers(v,B);if(ht.viewport(J),ht.scissor(_t),ht.setScissorTest(gt),H){let ct=It.get(v.texture);D.framebufferTexture2D(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_CUBE_MAP_POSITIVE_X+L,ct.__webglTexture,W)}else if(lt){let ct=L;for(let mt=0;mt<v.textures.length;mt++){let Rt=It.get(v.textures[mt]);D.framebufferTextureLayer(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0+mt,Rt.__webglTexture,W,ct)}}else if(v!==null&&W!==0){let ct=It.get(v.texture);D.framebufferTexture2D(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,ct.__webglTexture,W)}tt=-1};function ol(v){let L=It.get(v);if(L.__readFormat!==v.format||L.__readType!==v.type)L.__readFormat=v.format,L.__readType=v.type,L.__formatReadable=Ee.textureFormatReadable(v.format),L.__typeReadable=Ee.textureTypeReadable(v.type);return L}if(this.readRenderTargetPixels=function(v,L,W,B,H,lt,Mt,ct=0){if(!(v&&v.isWebGLRenderTarget)){Ct("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let mt=It.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&Mt!==void 0)mt=mt[Mt];if(Array.isArray(mt))mt=mt[0];if(mt){let Rt=ht.getBoundFramebuffer(D.READ_FRAMEBUFFER);ht.bindFramebuffer(D.READ_FRAMEBUFFER,mt);try{let Pt=v.textures[ct],{format:Vt,type:bt}=Pt;if(v.textures.length>1)D.readBuffer(D.COLOR_ATTACHMENT0+ct);let Ht=ol(Pt);if(Ht.__formatReadable===!1){Ct("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Ht.__typeReadable===!1){Ct("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}if(L>=0&&L<=v.width-B&&(W>=0&&W<=v.height-H))D.readPixels(L,W,B,H,j.convert(Vt),j.convert(bt),lt)}finally{ht.bindFramebuffer(D.READ_FRAMEBUFFER,Rt)}}},this.readRenderTargetPixelsAsync=async function(v,L,W,B,H,lt,Mt,ct=0){if(!(v&&v.isWebGLRenderTarget))throw Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let mt=It.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&Mt!==void 0)mt=mt[Mt];if(Array.isArray(mt))mt=mt[0];if(mt)if(L>=0&&L<=v.width-B&&(W>=0&&W<=v.height-H)){let Rt=ht.getBoundFramebuffer(D.READ_FRAMEBUFFER);ht.bindFramebuffer(D.READ_FRAMEBUFFER,mt);let Pt=v.textures[ct],{format:Vt,type:bt}=Pt;if(v.textures.length>1)D.readBuffer(D.COLOR_ATTACHMENT0+ct);let Ht=ol(Pt);if(Ht.__formatReadable===!1)throw Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Ht.__typeReadable===!1)throw Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ue=D.createBuffer();D.bindBuffer(D.PIXEL_PACK_BUFFER,ue),D.bufferData(D.PIXEL_PACK_BUFFER,lt.byteLength,D.STREAM_READ),D.readPixels(L,W,B,H,j.convert(Vt),j.convert(bt),0),D.bindBuffer(D.PIXEL_PACK_BUFFER,null),ht.bindFramebuffer(D.READ_FRAMEBUFFER,Rt);let se=D.fenceSync(D.SYNC_GPU_COMMANDS_COMPLETE,0);return D.flush(),await Pc(D,se,4),D.bindBuffer(D.PIXEL_PACK_BUFFER,ue),D.getBufferSubData(D.PIXEL_PACK_BUFFER,0,lt),D.bindBuffer(D.PIXEL_PACK_BUFFER,null),D.deleteBuffer(ue),D.deleteSync(se),lt}else throw Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(v,L=null,W=0){let B=Math.pow(2,-W),H=Math.floor(v.image.width*B),lt=Math.floor(v.image.height*B),Mt=L!==null?L.x:0,ct=L!==null?L.y:0;Nt.setTexture2D(v,0),ht.activeTexture(D.TEXTURE0),D.copyTexSubImage2D(D.TEXTURE_2D,W,0,0,Mt,ct,H,lt),ht.unbindTexture()},this.copyTextureToTexture=function(v,L,W=null,B=null,H=0,lt=0){let Mt,ct,mt,Rt,Pt,Vt,bt,Ht,ue,se=v.isCompressedTexture?v.mipmaps[lt]:v.image;if(W!==null)Mt=W.max.x-W.min.x,ct=W.max.y-W.min.y,mt=W.isBox3?W.max.z-W.min.z:1,Rt=W.min.x,Pt=W.min.y,Vt=W.isBox3?W.min.z:0;else{let qt=Math.pow(2,-H);if(Mt=Math.floor(v.width*qt),ct=Math.floor(v.height*qt),v.isDataArrayTexture)mt=se.depth;else if(v.isData3DTexture)mt=Math.floor(se.depth*qt);else mt=1;Rt=0,Pt=0,Vt=0}if(B!==null)bt=B.x,Ht=B.y,ue=B.z;else bt=0,Ht=0,ue=0;let ee=j.convert(L.format),Ie=j.convert(L.type),St;if(L.isData3DTexture)Nt.setTexture3D(L,0),St=D.TEXTURE_3D;else if(L.isDataArrayTexture||L.isCompressedArrayTexture)Nt.setTexture2DArray(L,0),St=D.TEXTURE_2D_ARRAY;else Nt.setTexture2D(L,0),St=D.TEXTURE_2D;ht.activeTexture(D.TEXTURE0),ht.pixelStorei(D.UNPACK_FLIP_Y_WEBGL,L.flipY),ht.pixelStorei(D.UNPACK_PREMULTIPLY_ALPHA_WEBGL,L.premultiplyAlpha),ht.pixelStorei(D.UNPACK_ALIGNMENT,L.unpackAlignment);let Ge=ht.getParameter(D.UNPACK_ROW_LENGTH),Jt=ht.getParameter(D.UNPACK_IMAGE_HEIGHT),ii=ht.getParameter(D.UNPACK_SKIP_PIXELS),Pe=ht.getParameter(D.UNPACK_SKIP_ROWS),Is=ht.getParameter(D.UNPACK_SKIP_IMAGES);ht.pixelStorei(D.UNPACK_ROW_LENGTH,se.width),ht.pixelStorei(D.UNPACK_IMAGE_HEIGHT,se.height),ht.pixelStorei(D.UNPACK_SKIP_PIXELS,Rt),ht.pixelStorei(D.UNPACK_SKIP_ROWS,Pt),ht.pixelStorei(D.UNPACK_SKIP_IMAGES,Vt);let Vn=v.isDataArrayTexture||v.isData3DTexture,si=L.isDataArrayTexture||L.isData3DTexture;if(v.isDepthTexture){let qt=It.get(v),Te=It.get(L),an=It.get(qt.__renderTarget),oe=It.get(Te.__renderTarget);ht.bindFramebuffer(D.READ_FRAMEBUFFER,an.__webglFramebuffer),ht.bindFramebuffer(D.DRAW_FRAMEBUFFER,oe.__webglFramebuffer);for(let ve=0;ve<mt;ve++){if(Vn)D.framebufferTextureLayer(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,It.get(v).__webglTexture,H,Vt+ve),D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,It.get(L).__webglTexture,lt,ue+ve);D.blitFramebuffer(Rt,Pt,Rt+Mt,Pt+ct,bt,Ht,bt+Mt,Ht+ct,D.DEPTH_BUFFER_BIT,D.NEAREST)}ht.bindFramebuffer(D.READ_FRAMEBUFFER,null),ht.bindFramebuffer(D.DRAW_FRAMEBUFFER,null)}else if(H!==0||v.isRenderTargetTexture||It.has(v)){let qt=It.get(v),Te=It.get(L);ht.bindFramebuffer(D.READ_FRAMEBUFFER,N),ht.bindFramebuffer(D.DRAW_FRAMEBUFFER,U);for(let an=0;an<mt;an++){if(Vn)D.framebufferTextureLayer(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,qt.__webglTexture,H,Vt+an);else D.framebufferTexture2D(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,qt.__webglTexture,H);if(si)D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,Te.__webglTexture,lt,ue+an);else D.framebufferTexture2D(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,Te.__webglTexture,lt);if(H!==0)D.blitFramebuffer(Rt,Pt,Rt+Mt,Pt+ct,bt,Ht,bt+Mt,Ht+ct,D.COLOR_BUFFER_BIT,D.NEAREST);else if(si)D.copyTexSubImage3D(St,lt,bt,Ht,ue+an,Rt,Pt,Mt,ct);else D.copyTexSubImage2D(St,lt,bt,Ht,Rt,Pt,Mt,ct)}ht.bindFramebuffer(D.READ_FRAMEBUFFER,null),ht.bindFramebuffer(D.DRAW_FRAMEBUFFER,null)}else if(si)if(v.isDataTexture||v.isData3DTexture)D.texSubImage3D(St,lt,bt,Ht,ue,Mt,ct,mt,ee,Ie,se.data);else if(L.isCompressedArrayTexture)D.compressedTexSubImage3D(St,lt,bt,Ht,ue,se.width,se.height,mt,ee,se.data);else D.texSubImage3D(St,lt,bt,Ht,ue,Mt,ct,mt,ee,Ie,se);else if(v.isDataTexture)D.texSubImage2D(D.TEXTURE_2D,lt,bt,Ht,Mt,ct,ee,Ie,se.data);else if(v.isCompressedTexture)D.compressedTexSubImage2D(D.TEXTURE_2D,lt,bt,Ht,se.width,se.height,ee,se.data);else D.texSubImage2D(D.TEXTURE_2D,lt,bt,Ht,Mt,ct,ee,Ie,se);if(ht.pixelStorei(D.UNPACK_ROW_LENGTH,Ge),ht.pixelStorei(D.UNPACK_IMAGE_HEIGHT,Jt),ht.pixelStorei(D.UNPACK_SKIP_PIXELS,ii),ht.pixelStorei(D.UNPACK_SKIP_ROWS,Pe),ht.pixelStorei(D.UNPACK_SKIP_IMAGES,Is),lt===0&&L.generateMipmaps===!0&&L.mipmapsAutoUpdate===!0)D.generateMipmap(St);ht.unbindTexture()},this.initRenderTarget=function(v){if(It.get(v).__webglFramebuffer===void 0)Nt.setupRenderTarget(v)},this.initTexture=function(v){if(v.isCubeTexture)Nt.setTextureCube(v,0);else if(v.isData3DTexture)Nt.setTexture3D(v,0);else if(v.isDataArrayTexture||v.isCompressedArrayTexture)Nt.setTexture2DArray(v,0);else Nt.setTexture2D(v,0);ht.unbindTexture()},this.resetState=function(){q=0,K=0,O=null,ht.reset(),it.reset()},typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return so}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=Gt._getDrawingBufferColorSpace(t),e.unpackColorSpace=Gt._getUnpackColorSpace()}}var Je=Math.PI*2,Kn=(t,e,n)=>t<e?e:t>n?n:t,Wn=(t)=>t<0?0:t>1?1:t,de=(t,e,n)=>t+(e-t)*n,ce=(t,e,n)=>{let i=Wn((n-t)/(e-t));return i*i*(3-2*i)};var jt=(t,e)=>Math.sqrt(t*t+e*e);class bi{s;constructor(t=1){this.s=t}next(){let t=this.s=this.s+1831565813|0;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}range(t,e){return t+(e-t)*this.next()}int(t,e){return Math.floor(this.range(t,e+1))}chance(t){return this.next()<t}pick(t){return t[Math.floor(this.next()*t.length)]}shuffle(t){for(let e=t.length-1;e>0;e--){let n=Math.floor(this.next()*(e+1));[t[e],t[n]]=[t[n],t[e]]}return t}}var ws=(t,e,n)=>{let i=Math.imul(t|0,374761393)+Math.imul(e|0,668265263)+Math.imul(n|0,1274126177);return i=Math.imul(i^i>>>13,1274126177),((i^i>>>16)>>>0)/4294967296},wh=ws;function ji(t,e,n=0){let i=Math.floor(t),s=Math.floor(e),r=t-i,a=e-s,o=r*r*(3-2*r),l=a*a*(3-2*a);return de(de(ws(i,s,n),ws(i+1,s,n),o),de(ws(i,s+1,n),ws(i+1,s+1,n),o),l)}function An(t,e,n=0,i=4){let s=0.5,r=1,a=0,o=0;for(let l=0;l<i;l++)a+=s*ji(t*r,e*r,n+l*17),o+=s,s*=0.5,r*=2.03;return a/o}function Ah(t,e,n,i,s,r){let a=s-n,o=r-i,l=a*a+o*o,c=l?Wn(((t-n)*a+(e-i)*o)/l):0;return{d:jt(t-n-a*c,e-i-o*c),t:c}}var re=2;class Rh{id;size;seed;hn;hgt;splat;block;water;props=[];hearths=[];pois=[];spawns=[];start={x:0,z:0};indoor=!1;ambientCold=0.6;buckets=new Map;constructor(t,e,n){this.id=t;this.size=e;this.seed=n;this.hn=e*re+1,this.hgt=new Float32Array(this.hn*this.hn),this.splat=new Uint8Array(this.hn*this.hn*4),this.block=new Uint8Array(this.hn*this.hn),this.water=new Uint8Array(e*e)}bed(t,e){let n=this.hn,i=Kn(t*re,0,n-1.001),s=Kn(e*re,0,n-1.001),r=i|0,a=s|0,o=i-r,l=s-a,c=a*n+r,d=this.hgt;return de(de(d[c],d[c+1],o),de(d[c+n],d[c+n+1],o),l)}height(t,e){let n=this.bed(t,e);return n<0&&this.isWater(t,e)?0:n}isWater(t,e){let n=t|0,i=e|0;return n>=0&&i>=0&&n<this.size&&i<this.size&&this.water[i*this.size+n]===1}blockedAt(t,e){let n=Math.round(t*re),i=Math.round(e*re);return n<2||i<2||n>=this.hn-2||i>=this.hn-2||this.block[i*this.hn+n]===1}add(t){let e={r:0,s:1,seed:wh(t.x*97,t.z*89,this.seed)*1e6|0,...t};if(this.props.push(e),e.cr||e.bx)this.index(e);return e}index(t){let e=Math.max(t.cr??0,jt(t.bx??0,t.bz??0))*t.s+0.1;for(let n=t.z-e>>2;n<=t.z+e>>2;n++)for(let i=t.x-e>>2;i<=t.x+e>>2;i++){let s=n*4096+i,r=this.buckets.get(s);if(r)r.push(t);else this.buckets.set(s,[t])}}removeCollider(t){for(let e of this.buckets.values()){let n=e.indexOf(t);if(n>=0)e.splice(n,1)}}addCollider(t){this.index(t)}near(t,e){return this.buckets.get((e>>2)*4096+(t>>2))??y0}collide(t,e,n=!1){let i=!1;for(let s=0;s<2;s++){let r=new Set;for(let u=-1;u<=1;u+=2)for(let h=-1;h<=1;h+=2)for(let f of this.near(t.x+h*e,t.z+u*e))r.add(f);for(let u of r){if(n&&u.low)continue;if(u.cr){let h=u.cr*u.s+e,f=t.x-u.x,x=t.z-u.z,y=f*f+x*x;if(y<h*h){let m=Math.sqrt(y)||0.0001;t.x=u.x+f/m*h,t.z=u.z+x/m*h,i=!0}}else if(u.bx){let h=Math.cos(u.r),f=Math.sin(u.r),x=t.x-u.x,y=t.z-u.z,m=x*h-y*f,g=x*f+y*h,S=u.bx*u.s,A=u.bz*u.s,w=Kn(m,-S,S),T=Kn(g,-A,A),b=m-w,p=g-T,M=b*b+p*p;if(M<e*e){let C=m,I=g;if(M>0.00000001){let P=Math.sqrt(M);C=w+b/P*e,I=T+p/P*e}else if(S-Math.abs(m)<A-Math.abs(g))C=Math.sign(m||1)*(S+e);else I=Math.sign(g||1)*(A+e);t.x=u.x+C*h+I*f,t.z=u.z-C*f+I*h,i=!0}}}let a=this.hn,o=Math.floor((t.x-e)*re),l=Math.ceil((t.x+e)*re),c=Math.floor((t.z-e)*re),d=Math.ceil((t.z+e)*re);for(let u=c;u<=d;u++)for(let h=o;h<=l;h++){if(!(h<2||u<2||h>=a-2||u>=a-2||this.block[u*a+h]===1))continue;let x=h/re,y=u/re,m=t.x-x,g=t.z-y,S=jt(m,g),A=e+0.22;if(S<A){let w=S>0.0001?(A-S)/S:A;t.x+=m*w,t.z+=g*w,i=!0}}}return i}ray(t,e,n,i,s=0.8){let r=jt(n-t,i-e),a=Math.ceil(r/0.35),o=this.height(t,e)+s,l=this.height(n,i)+s;for(let c=1;c<a;c++){let d=c/a,u=de(t,n,d),h=de(e,i,d);if(this.height(u,h)>de(o,l,d)+0.3)return d;for(let f of this.near(u,h)){if(f.low)continue;if(this.inside(f,u,h))return d}}return 1}inside(t,e,n,i=0){if(t.cr)return jt(e-t.x,n-t.z)<t.cr*t.s+i;let s=Math.cos(t.r),r=Math.sin(t.r),a=e-t.x,o=n-t.z;return Math.abs(a*s-o*r)<(t.bx??0)*t.s+i&&Math.abs(a*r+o*s)<(t.bz??0)*t.s+i}walkable(t,e,n=0.35){if(this.blockedAt(t,e))return!1;for(let i of this.near(t,e))if(this.inside(i,t,e,n))return!1;return!0}zoneAt(t,e){let n,i=1;for(let s of this.pois){let r=jt(t-s.x,e-s.z)/s.r;if(r<i)i=r,n=s}return n}finish(){let t=this.hn,e=this.hgt;for(let n=0;n<this.size;n++)for(let i=0;i<this.size;i++)this.water[n*this.size+i]=this.bed(i+0.5,n+0.5)<-0.12?1:0;for(let n=1;n<t-1;n++)for(let i=1;i<t-1;i++){let s=n*t+i,r=Math.abs(e[s+1]-e[s-1]),a=Math.abs(e[s+t]-e[s-t]),o=e[s]<-0.05&&e[s+1]<0.2&&e[s-1]<0.2&&e[s+t]<0.2&&e[s-t]<0.2;if(Math.max(r,a)>1.05&&!o)this.block[s]=1;if(Math.max(r,a)>0.75)this.splat[s*4+1]=255}}reach(t,e){let n=this.size,i=new Uint8Array(n*n),s=[(e|0)*n+(t|0)];i[s[0]]=1;while(s.length){let r=s.pop(),a=r%n,o=r/n|0;for(let[l,c]of M0){let d=a+l,u=o+c;if(d<1||u<1||d>=n-1||u>=n-1)continue;let h=u*n+d;if(i[h]||!this.walkable(d+0.5,u+0.5)||!this.walkable(a+0.5+l/2,o+0.5+c/2))continue;i[h]=1,s.push(h)}}return i}}var y0=[],M0=[[1,0],[-1,0],[0,1],[0,-1]],S0=[{w:2.2,p:[[128,246],[126,232],[134,218],[130,200],[122,184],[128,168],[128,150]]},{w:1.8,p:[[128,142],[146,138],[162,132],[178,128],[194,124],[206,118]]},{w:1.8,p:[[128,142],[110,140],[94,132],[78,126],[62,118],[50,112]]},{w:1.5,p:[[122,184],[108,190],[96,200],[84,208],[70,214]]},{w:1.3,p:[[134,218],[152,214],[168,206],[184,200],[200,202]]},{w:1.3,p:[[206,118],[214,102],[222,84],[220,62],[214,44]]},{w:1.2,p:[[50,112],[38,96],[32,78],[36,58],[42,44]]},{w:1.3,p:[[200,202],[212,184],[214,160],[206,140],[204,122]]},{w:1.2,p:[[70,214],[52,196],[44,172],[46,146],[54,118]]},{w:1.8,p:[[128,142],[130,126],[128,112],[128,104]]}],Pr=(t,e)=>{let n=1e9;for(let i of S0)for(let s=0;s+1<i.p.length;s++){let r=i.p[s],a=i.p[s+1],o=Ah(t,e,r[0],r[1],a[0],a[1]).d-i.w;if(o<n)n=o}return n},As=(t,e,n,i,s,r)=>jt((t-n)/s,(e-i)/r),Rn={x:128,z:62,rx:50,rz:36};function Ch(t=7){let e=new Rh("vale",256,t),i=e.hn,s=new bi(t);e.start={x:128,z:240},e.pois=[{id:"pass",name:"The South Pass",x:130,z:228,r:30},{id:"hob",name:"Hob",x:128,z:142,r:26},{id:"mere",name:"The Mere",x:Rn.x,z:Rn.z,r:46},{id:"orchard",name:"The Glass Orchard",x:206,z:116,r:32},{id:"seam",name:"The Deep Seam",x:46,z:110,r:30},{id:"marsh",name:"The Drowned Bell",x:66,z:214,r:34},{id:"pines",name:"The Black Pines",x:200,z:200,r:38},{id:"watch",name:"The North Watch",x:216,z:44,r:26},{id:"baths",name:"The Old Baths",x:40,z:42,r:24}];let r=(h,f)=>2.4+(An(h/58,f/58,t,3)-0.5)*7.5;for(let h=0;h<i;h++)for(let f=0;f<i;f++){let x=f/re,y=h/re,m=h*i+f,g=r(x,y),S=Math.min(x,y,256-x,256-y),A=ce(20,3,S+(An(x/9,y/9,5,3)-0.5)*12);g+=A*13;let w=(nt,vt,Tt,wt,yt)=>{let Yt=ce(wt,Tt,jt(x-nt,y-vt)+(ji(x/6,y/6,9)-0.5)*4);g=de(g,yt,Yt)};w(128,141,17,30,1.7),w(206,116,19,34,2.8),w(200,200,11,22,3.2),w(216,44,10,20,5.2),w(40,42,11,20,4.4),w(128,236,7,15,3.4);let T=jt(x-44,y-110),b=ce(0.2,0.9,(x-44)/(T+1));g=de(g,de(9.5,g,b),ce(36,24,T)*ce(12,18,T)),w(46,111,14,19+b*8,2);let p=As(x,y,66,214,34,28),M=ce(1.15,0.8,p);g=de(g,0.75-ce(0.5,0.62,An(x/9,y/9,31,3))*2.4,M);let C=As(x,y,Rn.x,Rn.z,Rn.rx,Rn.rz)+(An(x/14,y/14,77,3)-0.5)*0.16;g=de(g,0.9,ce(1.3,1.08,C)),g=de(g,-2.4,ce(1.04,0.94,C));let I=jt(x-128,y-52)+(ji(x/3,y/3,8)-0.5)*2;g=de(g,0.75,ce(8.5,5.5,I));let P=1.9,G=g/P,N=Math.floor(G),U=G-N,q=ce(0.52,0.7,ji(x/17,y/17,41)),K=de(0.035,0.42,q),O=(N+ce(0.5-K,0.5+K,U))*P,tt=ce(0.9,1.3,g)*(1-M)*ce(1.12,1.3,C),k=de(g,O+(g-O)*0.12,tt),J=Pr(x,y)+(ji(x/2.5,y/2.5,13)-0.5)*0.8,_t=ce(5.5,0.6,J);if(k=de(k,Math.max(g,M>0.3||C<1.15?0.5:-9),_t),k+=(An(x/3.2,y/3.2,21,2)-0.5)*0.22*(1-_t*0.7),k>-0.3&&k<0.12)k=k>-0.05?0.14:-0.3;e.hgt[m]=k;let gt=m*4,Q=ce(0.42,0.6,An(x/22,y/22,91,3));e.splat[gt]=Wn(ce(0.5,-0.4,J)*1)*255,e.splat[gt+1]=Wn(ce(6,9,k)*0.6+A*0.7)*255,e.splat[gt+2]=Wn(M*0.8+ce(1.2,1.02,C)*0.4)*255,e.splat[gt+3]=Wn((0.35+Q*0.6)*ce(0,1.6,J)*(k>0.1?1:0))*255}e.finish();let a=Math.PI/4,o=(h,f,x,y,m,g=!1)=>{e.hearths.push({id:h,name:f,x,z:y,r:m,lit:g,great:g}),e.add({t:g?"greathearth":"hearth",x,z:y,r:a,cr:g?1.7:0.75,id:h,low:!g})};o("great","The Great Hearth of Hob",128,141,24,!0),o("pass","Pass Hearth",125,229,13),o("orchard","Orchard Hearth",199,125,14),o("seam","Pithead Hearth",57,117,13),o("marsh","Causeway Hearth",79,205,13),o("pines","Lodge Hearth",200,203,13),o("watch","Watch Hearth",215,47,13),o("baths","Bath Hearth",42,46,14),o("shore","Boathouse Hearth",132,108,12);let l=(h,f,x,y,m,g,S)=>e.add({t:h,x:f,z:x,r:y,bx:m,bz:g,id:S});l("house",115,133,a,3.1,2.4,"inn"),l("house2",141,132,-a,2.6,2.2,"smithy"),l("longhouse",128,126.5,0,4.2,2.4,"reeve"),l("cottage",112,146,-a,2.1,1.9),l("cottage",145,146,a,2.1,1.9),l("cottage",118,156,a,2.1,1.9),l("cottage",139,156.5,-a,2.1,1.9),l("cottage",206,104,a,2.1,1.9,"orrin"),l("lodge",194,196,a,2.9,2.2,"lodge"),l("boathouse",121,107,-a,2.7,2.2,"boathouse"),l("minehead",34,108,a,2.4,1.8,"mine"),l("shed",52,102,-a,1.7,1.4),l("shed",49,122,a,1.7,1.4),l("belltower",58,216,a,1.9,1.9,"bell"),l("watchtower",220,40,a,1.6,1.6,"watch");let c=(h,f,x,y,m="fence")=>{let g=jt(x-h,y-f),S=Math.max(1,Math.round(g/1.6)),A=Math.atan2(-(y-f),x-h);for(let w=0;w<S;w++){let T=(w+0.5)/S;e.add({t:m,x:de(h,x,T),z:de(f,y,T),r:A,bx:g/S/2,bz:0.14,low:!0})}};c(104,150,113,159),c(143,159,152,150),c(100,136,107,128,"palisade"),c(149,128,156,135,"palisade");for(let[h,f,x]of[[124,146,"cart"],[133,146.5,"barrels"],[120,138.5,"barrels"],[136,137,"woodpile"],[111,137,"woodpile"],[131,151,"well"],[124,166,"sign"],[146,135,"anvil"],[126,234,"cart"],[130,238,"crates"],[54,113,"cart"],[42,114,"crates"],[40,105,"crates"],[48,108,"orepile"],[38,116,"orepile"],[43,101,"orepile"],[202,207,"woodpile"],[196,206,"sled"],[126,110,"rowboat"],[117,104,"rowboat"],[137,106,"rowboat"],[210,48,"crates"]])e.add({t:x,x:h,z:f,r:s.range(0,6.28),cr:x==="sign"?0.2:x==="orepile"?1.1:0.65,low:!0});for(let[h,f]of[[122,135],[134,135],[121,147],[135,148],[128,160],[128,118],[60,120],[200,119],[212,119]])e.add({t:"lamppost",x:h,z:f,cr:0.18,low:!0});for(let h=0;h<6;h++)for(let f=0;f<8;f++){let x=186+f*5.6+h%2*2.2,y=98+h*6.4;if(jt(x-206,y-114)<7||Pr(x,y)<1.2||jt(x-199,y-125)<4||jt(x-206,y-104)<4.5)continue;e.add({t:"apple",x:x+s.range(-0.4,0.4),z:y+s.range(-0.4,0.4),r:s.range(0,6.28),s:s.range(0.9,1.15),cr:0.32})}for(let h=0;h<9;h++){let f=h/9*6.283;e.add({t:h%3===1?"columnbroken":"column",x:36+Math.cos(f)*6.5,z:38+Math.sin(f)*5,cr:0.42,r:f})}for(let h=0;h<7;h++){let f=h/7*6.283+0.3;e.add({t:"standing",x:128+Math.cos(f)*6.2,z:52+Math.sin(f)*5.4,cr:0.5,r:f,s:s.range(0.8,1.3)})}let d=(h,f,x)=>{for(let y of e.near(h,f))if(e.inside(y,h,f,x))return!1;return!0},u=(h,f)=>jt(h-128,f-142)<25;for(let h=0;h<14000;h++){let f=s.range(4,252),x=s.range(4,252);if(e.bed(f,x)<0.2||Pr(f,x)<1.3||e.blockedAt(f,x))continue;let m=As(f,x,66,214,34,28),g=jt(f-206,x-114),S=jt(f-46,x-111),A=jt(f-200,x-200);if(u(f,x)||g<24||S<16||A<9||jt(f-38,x-42)<11||jt(f-216,x-45)<8||jt(f-128,x-52)<10||jt(f-126,x-232)<7)continue;let w=ce(0.46,0.62,An(f/22,x/22,91,3))*0.8+0.03;if(A<42)w=Math.max(w,0.75);if(m<1)w*=0.12;if(As(f,x,Rn.x,Rn.z,Rn.rx,Rn.rz)<1.22)w*=0.15;if(s.next()>w||!d(f,x,1.15))continue;let T=m<1.1?0.9:0.1;e.add({t:s.chance(T)?"deadtree":s.chance(0.82)?"pine":"birch",x:f,z:x,r:s.range(0,6.28),s:s.range(0.75,1.35),cr:0.34})}for(let h=0;h<2600;h++){let f=s.range(4,252),x=s.range(4,252);if(e.bed(f,x)<0.2||Pr(f,x)<0.9||u(f,x)||!d(f,x,0.7))continue;let m=s.next();if(As(f,x,66,214,34,28)<1.05){if(m<0.75)e.add({t:"reeds",x:f,z:x,r:s.range(0,6.28),s:s.range(0.8,1.3)});continue}if(m<0.2)e.add({t:"boulder",x:f,z:x,r:s.range(0,6.28),s:s.range(0.6,1.5),cr:0.62});else if(m<0.42)e.add({t:"rocks",x:f,z:x,r:s.range(0,6.28),s:s.range(0.7,1.4)});else if(m<0.5)e.add({t:"log",x:f,z:x,r:s.range(0,6.28),bx:1.1,bz:0.3,low:!0});else if(m<0.58)e.add({t:"stump",x:f,z:x,r:s.range(0,6.28),cr:0.36,low:!0});else if(m<0.86)e.add({t:"bush",x:f,z:x,r:s.range(0,6.28),s:s.range(0.7,1.2)})}return e}class Uo{p=[];n=[];c=[];a=[];m=new Qt;stack=[];bone=0;wind=0;snow=1;bloom=0;glow=0;rng;constructor(t=1){this.rng=new bi(t)}push(){return this.stack.push(this.m.clone()),this}pop(){return this.m=this.stack.pop(),this}at(t,e,n,i=0,s=0,r=0,a=1){return this.m.multiply(new Qt().compose(new z(t,e,n),new je().setFromEuler(new Mn(i,s,r)),new z(a,a,a))),this}g(t,e,n,i,s,r,a){return this.push().at(t,e,n,i,s,r),a(),this.pop()}set(t){return Object.assign(this,t),this}tri(t,e,n,i,s,r,a){let o=T0.set(...t).applyMatrix4(this.m),l=w0.set(...e).applyMatrix4(this.m),c=A0.set(...n).applyMatrix4(this.m),d=null;if(!s)d=R0.copy(l).sub(o).cross(C0.copy(c).sub(o)).normalize();let u=new Dt().getNormalMatrix(this.m),h=(i>>16&255)/255,f=(i>>8&255)/255,x=(i&255)/255;for(let[y,m]of[[o,s],[l,r],[c,a]]){this.p.push(y.x,y.y,y.z);let g=m?I0.set(...m).applyMatrix3(u).normalize():d;this.n.push(g.x,g.y,g.z),this.c.push(h,f,x,this.glow),this.a.push(this.bone,this.wind,this.snow,this.bloom)}}quad(t,e,n,i,s){this.tri(t,e,n,s),this.tri(t,n,i,s)}box(t,e,n,i,s={}){let r=t/2,a=n/2,o=s.y??0,l=o+e,c=r*(s.tx??1),d=a*(s.tz??s.tx??1),u=s.sx??0,h=s.sz??0,f=s.top??i,x=s.side??i,y=[-r,o,a],m=[r,o,a],g=[r,o,-a],S=[-r,o,-a],A=[-c+u,l,d+h],w=[c+u,l,d+h],T=[c+u,l,-d+h],b=[-c+u,l,-d+h];return this.quad(y,m,w,A,i),this.quad(m,g,T,w,x),this.quad(g,S,b,T,i),this.quad(S,y,A,b,x),this.quad(A,w,T,b,f),this.quad(S,g,m,y,i),this}cyl(t,e,n,i,s={}){let r=s.seg??8,a=s.y??0,o=a+n,l=(t-e)/n;for(let c=0;c<r;c++){let d=c/r*Je,u=(c+1)/r*Je,h=Math.sin(d),f=Math.cos(d),x=Math.sin(u),y=Math.cos(u),m=[h,l,f],g=[x,l,y],S=s.flat,A=[h*t,a,f*t],w=[x*t,a,y*t],T=[x*e,o,y*e],b=[h*e,o,f*e];if(S)this.quad(A,w,T,b,i);else this.tri(A,w,T,i,m,g,g),this.tri(A,T,b,i,m,g,m);if(e>0.001&&!s.open)this.tri(b,T,[0,o,0],s.top??i);if(t>0.001&&!s.open)this.tri(w,A,[0,a,0],i)}return this}ball(t,e,n={}){let i=n.seg??7,s=Math.max(3,Math.round(i*0.7)),r=n.sx??1,a=n.sy??1,o=n.sz??1,l=n.y??0,c=n.rough??0,d=[];for(let f=0;f<=s;f++){let x=[];for(let y=0;y<i;y++){let m=f/s*Math.PI,g=y/i*Je+f%2*(Math.PI/i),S=1+(this.rng.next()-0.5)*c;x.push([Math.sin(m)*Math.sin(g)*t*r*S,l+Math.cos(m)*t*a*S,Math.sin(m)*Math.cos(g)*t*o*S])}d.push(x)}let u=(f)=>[f[0]/(r*r),(f[1]-l)/(a*a),f[2]/(o*o)],h=n.flat||c>0;for(let f=0;f<s;f++)for(let x=0;x<i;x++){let y=d[f][x],m=d[f][(x+1)%i],g=d[f+1][(x+1)%i],S=d[f+1][x],A=n.under!==void 0&&f>=s/2?n.under:e;if(h){if(f<s-1)this.tri(y,S,g,A);f>0,this.tri(y,g,m,A)}else this.tri(y,S,g,A,u(y),u(S),u(g)),this.tri(y,g,m,A,u(y),u(g),u(m))}return this}limb(t,e,n,i,s,r=6){let a=new z(...t),o=new z(...e),l=a.distanceTo(o),c=new je().setFromUnitVectors(b0,o.clone().sub(a).normalize());return this.push(),this.m.multiply(new Qt().compose(a,c,E0)),this.cyl(n,i,l,s,{seg:r}),this.pop()}geo(){let t=new Fe;return t.setAttribute("position",new me(this.p,3)),t.setAttribute("normal",new me(this.n,3)),t.setAttribute("color",new Yi(this.c.map((e)=>Math.round(e*255)),4,!0)),t.setAttribute("aux",new me(this.a,4)),t}}var b0=new z(0,1,0),E0=new z(1,1,1),T0=new z,w0=new z,A0=new z,R0=new z,C0=new z,I0=new z,en=(t,e)=>{let n=(i)=>Math.max(0,Math.min(255,Math.round(e<1?i*e:i+(255-i)*(e-1))));return n(t>>16&255)<<16|n(t>>8&255)<<8|n(t&255)};var he=7031346,le=4862757,ze=9069636,ti=7170674,wi=5065300,mn=4014152,Ih=12166278,Ph=8217144,Lh=4869214,Oo=16756810;var Fo=(t,e,n)=>{t.set({wind:0.2}).cyl(0.17,0.1,e*0.5,le,{seg:6});let i=5;for(let s=0;s<i;s++){let r=s/(i-1),a=0.55+r*e*0.72,o=n*(1-r*0.78),l=e*0.34*(1-r*0.35),d=t.rng.range(0,6),u=[2046512,2508858,2970690][s%3];t.set({wind:0.4+r*1.2});for(let h=0;h<14;h++){let f=h/14*Je+d,x=(h+1)/14*Je+d,y=o*(h%2?0.7:1.05),m=o*(h%2?1.05:0.7),g=h%2?0.1:-0.12,S=h%2?-0.12:0.1;t.tri([Math.sin(f)*y,a+g,Math.cos(f)*y],[Math.sin(x)*m,a+S,Math.cos(x)*m],[0,a+l,0],h%4<2?u:en(u,0.86)),t.tri([Math.sin(x)*m,a+S,Math.cos(x)*m],[Math.sin(f)*y,a+g,Math.cos(f)*y],[0,a+0.2,0],en(u,0.5))}}},ts=(t,e,n,i,s,r)=>{t.set({wind:0.15}),t.limb([0,0,0],[0.1,n*0.5,0.05],0.2,0.14,e),t.limb([0.1,n*0.5,0.05],[-0.05,n*0.8,0],0.14,0.07,e);for(let a=0;a<s;a++){let o=a/s*Je+t.rng.range(-0.4,0.4),l=n*t.rng.range(0.38,0.7),c=i*t.rng.range(0.7,1.1),d=Math.sin(o)*c,u=Math.cos(o)*c,h=l+c*t.rng.range(0.4,0.9);t.set({wind:0.5}),t.limb([0.05,l,0],[d*0.6,l+(h-l)*0.55,u*0.6],0.09,0.055,e,5),t.limb([d*0.6,l+(h-l)*0.55,u*0.6],[d,h,u],0.055,0.025,e,4),t.limb([d*0.6,l+(h-l)*0.55,u*0.6],[d*0.7+u*0.35,h+0.1,u*0.7-d*0.35],0.045,0.02,e,4),r?.(d*0.8,h+0.05,u*0.8)}},Dh=(t,e,n,i,s,r,a,o)=>{let l=e/2+r,c=n/2+r,d=i-r*(s/(n/2))*0.55;t.quad([-l,d+0.13,c],[l,d+0.13,c],[l,i+s+0.13,0],[-l,i+s+0.13,0],a),t.quad([l,d+0.13,-c],[-l,d+0.13,-c],[-l,i+s+0.13,0],[l,i+s+0.13,0],en(a,0.9)),t.quad([-l,d,c],[l,d,c],[l,d+0.13,c],[-l,d+0.13,c],en(a,0.6)),t.quad([l,d,c],[l,d,c],[l,i+s+0.13,0],[l,d+0.13,c],en(a,0.6));for(let h of[-1,1]){let f=h*e/2;if(h>0)t.tri([f,i,n/2],[f,i,-n/2],[f,i+s,0],o);else t.tri([f,i,-n/2],[f,i,n/2],[f,i+s,0],o);let x=h*l;t.push();for(let y of[-1,1])t.limb([x,d+0.065,y*c],[x,i+s+0.13,0],0.09,0.09,le,4);t.pop()}for(let h=1;h<5;h++)for(let f of[-1,1]){let x=h/5,y=f*c*(1-x),m=d+0.13+(i+s-d)*x+0.02;t.box(e+r*2,0.05,0.09,en(a,0.78),{y:0}),t.p.splice(-108),t.n.splice(-108),t.c.splice(-144),t.a.splice(-144),t.g(0,m,y,0,0,0,()=>t.box(e+r*2+0.02,0.05,0.1,en(a,0.74)))}},Re=(t,e,n,i,s,r=0.55,a=0.6)=>t.g(e,n,i,0,s,0,()=>{t.box(r+0.18,a+0.18,0.07,le,{y:-0.09}),t.set({glow:0.85}),t.g(0,0,0.03,0,0,0,()=>t.box(r,a,0.05,Oo)),t.set({glow:0}),t.g(0,0,0.07,0,0,0,()=>{t.box(0.06,a,0.02,le),t.box(r,0.06,0.02,le,{y:a/2-0.03})})}),Qn=(t,e,n,i)=>t.g(e,0,n,0,i,0,()=>{t.box(1.05,1.75,0.1,le),t.g(0,0.05,0.04,0,0,0,()=>{t.box(0.82,1.58,0.08,8014388);for(let s of[0.35,1.15])t.g(0,s,0.05,0,0,0,()=>t.box(0.8,0.09,0.03,mn))}),t.g(0,0,0.35,0,0,0,()=>t.box(1.2,0.12,0.6,ti))}),Ei=(t,e,n,i,s)=>t.g(e,n,i,0,0,0,()=>{t.box(0.72,s,0.72,ti,{side:wi,tx:0.9}),t.g(0,s,0,0,0,0,()=>t.box(0.86,0.16,0.86,wi))}),jn=(t,e,n,i,s,r,a={})=>{if(t.box(e+0.16,0.45,n+0.16,ti,{side:wi}),t.g(0,0.4,0,0,0,0,()=>t.box(e,i-0.4,n,r,{side:en(r,0.9)})),a.timber!==!1){for(let o of[-1,1])for(let l of[-1,1])t.g(o*e/2,0.4,l*n/2,0,0,0,()=>t.box(0.2,i-0.4,0.2,le));for(let o of[-1,1])t.g(0,i-0.18,o*n/2,0,0,0,()=>t.box(e+0.1,0.18,0.12,le)),t.g(0,i*0.55,o*n/2,0,0,0,()=>t.box(e,0.13,0.08,le)),t.g(e*0.25,0.4,o*n/2,0,0,0,()=>t.box(0.13,i-0.4,0.08,le));for(let o of[-1,1])t.g(o*e/2,i-0.18,0,0,0,0,()=>t.box(0.12,0.18,n+0.1,le))}Dh(t,e,n,i,n*0.42,0.38,s,en(r,0.94))},Ti=(t,e,n,i,s=7,r=0.2)=>{let a=[];for(let c=0;c<s;c++){let d=c/s*Je,u=e*t.rng.range(0.75,1.15);a.push([Math.sin(d)*u,Math.cos(d)*u])}let o=a.map(([c,d])=>[c*0.86+r*0.2,n*t.rng.range(0.5,0.75),d*0.86]),l=[r*e,n,-r*e*0.5];for(let c=0;c<s;c++){let d=(c+1)%s,u=c%2?i:en(i,0.88);t.quad([a[c][0],0,a[c][1]],[a[d][0],0,a[d][1]],o[d],o[c],u),t.tri(o[c],o[d],l,en(u,1.08))}},Lr={pine:[(t)=>Fo(t,5.2,1.5),(t)=>Fo(t,6.4,1.65),(t)=>Fo(t,4.1,1.35)],birch:[(t)=>ts(t,12170154,4.2,1.2,6,(e,n,i)=>{t.set({bloom:1,wind:1}),t.g(e,n,i,0,0,0,()=>t.ball(0.75,9416252,{seg:7,rough:0.35,under:6258736,sy:0.75})),t.set({bloom:0})}),(t)=>{ts(t,12893876,5,1.05,5,(e,n,i)=>{t.set({bloom:1,wind:1}),t.g(e,n,i,0,0,0,()=>t.ball(0.68,10729534,{seg:7,rough:0.35,under:7178800,sy:0.8})),t.set({bloom:0})})}],apple:[(t)=>ts(t,5914680,2.3,1.15,7,(e,n,i)=>{t.set({bloom:1,wind:1}),t.g(e,n,i,0,0,0,()=>t.ball(0.62,15775940,{seg:7,rough:0.35,under:13205398,sy:0.75})),t.set({bloom:0})}),(t)=>ts(t,6506040,2.1,1.25,6,(e,n,i)=>{t.set({bloom:1,wind:1}),t.g(e,n,i,0,0,0,()=>t.ball(0.66,16176086,{seg:7,rough:0.35,under:13998758,sy:0.75})),t.set({bloom:0})})],deadtree:[(t)=>ts(t,5523786,3.2,1.15,5),(t)=>ts(t,4932164,2.5,1.35,4)],bush:[(t)=>{t.set({wind:0.6});for(let e=0;e<5;e++){let n=t.rng.range(0,Je);t.limb([0,0,0],[Math.sin(n)*0.45,t.rng.range(0.5,0.75),Math.cos(n)*0.45],0.035,0.015,5981750,4)}t.set({bloom:1}),t.g(0,0.4,0,0,0,0,()=>t.ball(0.5,5537850,{rough:0.4,seg:7,under:3495980,sy:0.7})),t.set({bloom:0});for(let e=0;e<5;e++)t.g(t.rng.range(-0.35,0.35),t.rng.range(0.45,0.72),t.rng.range(-0.3,0.35),0,0,0,()=>t.ball(0.055,12728884,{seg:4}))}],reeds:[(t)=>{t.set({wind:2.2});for(let e=0;e<11;e++){let n=t.rng.range(-0.45,0.45),i=t.rng.range(-0.4,0.4),s=t.rng.range(0.9,1.6);if(t.limb([n,0,i],[n+t.rng.range(-0.12,0.12),s,i],0.028,0.014,e%2?10257488:8350531,3),e%2)t.g(n,s-0.1,i,0,0,0,()=>t.cyl(0.05,0.05,0.26,5911844,{seg:4}))}}],boulder:[(t)=>Ti(t,0.7,0.85,7039090),(t)=>{Ti(t,0.6,1.1,6578798,6,-0.2),t.g(0.5,0,0.3,0,1,0,()=>Ti(t,0.35,0.4,7630970,6))}],rocks:[(t)=>{for(let e=0;e<4;e++)t.g(t.rng.range(-0.5,0.5),0,t.rng.range(-0.4,0.4),0,t.rng.range(0,6),0,()=>Ti(t,t.rng.range(0.12,0.28),t.rng.range(0.12,0.3),7368054,5))}],log:[(t)=>{t.g(-1.1,0.27,0,0,0,-Math.PI/2,()=>t.cyl(0.29,0.25,2.2,6112307,{seg:8,top:11570524})),t.limb([0.2,0.4,0],[0.5,0.95,0.2],0.09,0.05,6112307,5)}],stump:[(t)=>t.cyl(0.4,0.3,0.42,6112307,{seg:8,top:11570524})],house:[(t)=>{jn(t,6,4.6,2.5,6962998,Ih),Qn(t,-0.6,2.32,0),Re(t,1.4,1.1,2.31,0),Re(t,-2.1,1.1,2.31,0),Re(t,3.01,1.1,0.8,Math.PI/2),Re(t,3.01,1.1,-0.9,Math.PI/2),Re(t,3.01,2.75,0,Math.PI/2,0.45,0.45),Ei(t,-1.9,2.6,-0.8,2.4),t.g(-0.6,2.05,2.75,0,0,0,()=>{t.box(1.5,0.1,0.9,6962998)}),t.g(0.6,1.9,2.6,0,0,0,()=>{t.box(0.08,0.08,0.7,mn),t.g(0,-0.5,0.25,0,Math.PI/2,0,()=>t.box(0.62,0.45,0.06,10119983))})}],house2:[(t)=>{jn(t,5,4.2,2.2,Lh,8618111,{timber:!1}),Qn(t,-1.2,2.12,0),t.g(1,0,2.6,0,0,0,()=>{for(let e of[-1,1])t.g(e,0,0.6,0,0,0,()=>t.box(0.16,1.9,0.16,le));t.g(0,1.9,0.1,0.16,0,0,()=>t.box(2.4,0.1,1.7,Lh)),t.g(0,0,-0.1,0,0,0,()=>{t.box(1.1,0.8,0.8,wi),t.set({glow:0.95}),t.g(0,0.8,0,0,0,0,()=>t.box(0.8,0.07,0.5,16747052)),t.set({glow:0})})}),Re(t,2.51,1,0,Math.PI/2),Ei(t,1.1,2,-0.5,2.7)}],longhouse:[(t)=>{jn(t,8.4,4.6,2.9,5587534,11048060),Qn(t,0,2.32,0);for(let e of[-3,-1.7,1.7,3])Re(t,e,1.25,2.31,0,0.5,0.8);Re(t,4.21,1.2,0,Math.PI/2,0.8,0.8),Ei(t,2.6,3,-0.8,2.6),Ei(t,-2.6,3,-0.8,2.6);for(let e of[-1.1,1.1])t.g(e,0,2.9,0,0,0,()=>t.box(0.2,2.2,0.2,le));t.g(0,2.2,2.75,0,0,0,()=>t.box(2.7,0.14,1.1,5587534)),t.g(0,2.35,3.25,0,0,0,()=>t.box(1,0.6,0.05,9187114))}],cottage:[(t)=>{jn(t,4,3.6,2,Ph,Ih),Qn(t,-0.7,1.82,0),Re(t,1,0.95,1.81,0),Re(t,2.01,0.95,0,Math.PI/2),Ei(t,1,2.1,-0.5,1.9)},(t)=>{jn(t,4,3.6,2,7227962,11049608),Qn(t,0.7,1.82,0),Re(t,-0.9,0.95,1.81,0),Re(t,2.01,0.95,0,Math.PI/2),Ei(t,-1,2.1,-0.5,1.9)}],lodge:[(t)=>{jn(t,5.6,4.2,2.3,4082242,7295288);for(let e=0;e<6;e++)t.g(0,0.35+e*0.32,0,0,0,0,()=>t.box(5.72,0.1,4.32,5585449));Qn(t,0,2.18,0),Re(t,1.7,1,2.17,0),Re(t,2.87,1,0,Math.PI/2),Ei(t,-1.6,2.4,-0.4,2.3),t.g(0,2.4,2.6,0,0,0,()=>{for(let e of[-1,1])t.limb([0,0,0],[e*0.5,0.55,0],0.05,0.03,14208440,4),t.limb([e*0.3,0.3,0],[e*0.35,0.75,0],0.035,0.02,14208440,4)})}],boathouse:[(t)=>{jn(t,5.2,4.2,2.3,4608604,7174784),t.g(0,0,2.12,0,0,0,()=>{t.box(2.4,1.9,0.1,le),t.g(0,0.05,0.04,0,0,0,()=>t.box(2.1,1.7,0.08,2761762))}),Re(t,2.61,1,0,Math.PI/2),t.g(-2,0,2.5,0.2,0,0.3,()=>t.box(0.12,2.2,0.06,ze))}],shed:[(t)=>{jn(t,3.2,2.6,1.8,5062712,6377535),Qn(t,0,1.32,0),t.g(1.2,0,1.5,0,0,0.1,()=>t.limb([0,0,0],[0,1.4,0],0.03,0.03,ze,4))}],minehead:[(t)=>{Ti(t,3.4,3.6,5591388,9,0.1),t.g(0,0,2.7,0,0,0,()=>{for(let e of[-1.1,1.1])t.box(0.01,0.01,0.01,he).g(e,0,0,0,0,0,()=>t.box(0.36,2.4,0.5,he,{side:le}));t.g(0,2.3,0,0,0,0,()=>t.box(3,0.42,0.6,he,{side:le})),t.g(0,0,-0.25,0,0,0,()=>t.box(2,2.3,0.3,789008));for(let e of[-0.45,0.45])t.g(e,0.02,1.4,0,0,0,()=>t.box(0.08,0.08,3,mn));for(let e=0;e<5;e++)t.g(0,0.01,0.2+e*0.6,0,0,0,()=>t.box(1.4,0.05,0.18,le));t.g(1.1,1.7,0.4,0,0,0,()=>{t.set({glow:0.9}),t.box(0.2,0.28,0.2,Oo),t.set({glow:0})})})}],belltower:[(t)=>{t.box(3.8,4.4,3.8,6251632,{side:5264482,tx:0.92}),t.g(0,4.4,0,0,0,0,()=>{for(let e of[-1.5,1.5])for(let n of[-1.5,1.5])t.g(e,0,n,0,0,0,()=>t.box(0.42,1.9,0.42,6251632));t.box(3.6,0.2,3.6,5264482),t.g(0,0.55,0,0,0,0,()=>t.cyl(0.62,0.36,0.95,10517050,{seg:9})),t.g(0,1.9,0,0,Math.PI/4,0,()=>t.cyl(2.9,0.02,2.4,3950164,{seg:4,flat:!0}))}),Qn(t,0,1.92,0),Re(t,0,2.5,1.84,0,0.4,0.9),Re(t,1.84,2.5,0,Math.PI/2,0.4,0.9)}],watchtower:[(t)=>{for(let e of[-1.2,1.2])for(let n of[-1.2,1.2])t.limb([e*1.15,0,n*1.15],[e,4,n],0.16,0.13,he,5);t.limb([-1.35,0.3,1.35],[1.2,3.8,1.2],0.08,0.08,le,4),t.limb([1.35,0.3,1.35],[1.2,3.8,-1.2],0.08,0.08,le,4),t.g(0,3.9,0,0,0,0,()=>{t.box(3.1,0.2,3.1,ze);for(let e of[-1,1]){t.g(0,0.2,e*1.45,0,0,0,()=>t.box(3,0.7,0.1,he)),t.g(e*1.45,0.2,0,0,0,0,()=>t.box(0.1,0.7,3,le));for(let n of[-1,1])t.g(e*1.35,0.2,n*1.35,0,0,0,()=>t.box(0.14,1.9,0.14,le))}t.g(0,2.1,0,0,Math.PI/4,0,()=>t.cyl(2.6,0.02,1.4,5062712,{seg:4,flat:!0}))})}],hearth:[(t)=>{t.cyl(0.85,0.72,0.42,ti,{seg:9,top:wi,flat:!0});for(let e=0;e<9;e++){let n=e/9*Je;t.g(Math.sin(n)*0.66,0.38,Math.cos(n)*0.66,0,n,0,()=>t.box(0.42,0.26,0.26,e%2?ti:8091520))}for(let e=0;e<4;e++)t.g(0,0.5,0,0,e*0.8,0,()=>t.limb([-0.4,0,0],[0.3,0.22,0],0.07,0.06,2761252,5));for(let e of[-1,1])t.g(e*0.85,0,0,0,0,0,()=>t.limb([0,0,0],[-e*0.12,1.75,0],0.07,0.05,mn,5));t.g(0,1.72,0,0,0,0,()=>t.box(1.7,0.09,0.09,mn))}],greathearth:[(t)=>{t.cyl(2.1,1.95,0.35,wi,{seg:12,flat:!0,top:ti}),t.cyl(1.55,1.35,0.95,ti,{seg:12,flat:!0,top:2761252,y:0.35});for(let e=0;e<6;e++){let n=e/6*Je+0.52;t.g(Math.sin(n)*1.28,1,Math.cos(n)*1.28,0,n,0,()=>{t.box(0.34,2.1,0.34,wi,{sz:-0.35})})}t.g(0,3,0,0,0,0,()=>t.cyl(1.05,0.8,0.3,mn,{seg:12,flat:!0})),t.g(0,1.3,0,0,0,0,()=>{t.set({glow:0.95}),t.ball(0.62,16751162,{sy:1.35,seg:9}),t.set({glow:0})})}],lamppost:[(t)=>{t.limb([0,0,0],[0,2.3,0],0.07,0.05,mn,5),t.g(0.22,2.25,0,0,0,0,()=>t.box(0.55,0.06,0.06,mn)),t.g(0.42,1.85,0,0,0,0,()=>{t.set({glow:0.95}),t.box(0.2,0.28,0.2,Oo),t.set({glow:0}),t.g(0,0.28,0,0,Math.PI/4,0,()=>t.cyl(0.22,0.02,0.14,mn,{seg:4,flat:!0}))})}],fence:[(t)=>{for(let e of[-0.75,0.05])t.g(e,0,0,0,0,t.rng.range(-0.06,0.06),()=>t.box(0.13,0.95,0.13,he,{tx:0.8}));t.g(0,0.35,0,0,0,0.03,()=>t.box(1.65,0.11,0.07,ze)),t.g(0,0.68,0,0,0,-0.04,()=>t.box(1.65,0.11,0.07,ze))}],palisade:[(t)=>{for(let e=0;e<5;e++){let n=t.rng.range(1.7,2.1);t.g(-0.66+e*0.33,0,0,0,0,0,()=>{t.cyl(0.18,0.17,n,e%2?he:ze,{seg:6}),t.g(0,n,0,0,0,0,()=>t.cyl(0.17,0.01,0.3,ze,{seg:6}))})}t.g(0,1.1,0.14,0,0,0,()=>t.box(1.7,0.12,0.1,le))}],cart:[(t)=>{t.g(0,0.5,0,0,0,0.05,()=>{t.box(1.6,0.12,0.95,ze);for(let e of[-1,1])t.g(0,0.1,e*0.45,0,0,0,()=>t.box(1.6,0.35,0.07,he));t.g(-0.78,0.1,0,0,0,0,()=>t.box(0.07,0.35,0.9,he)),t.g(0.1,0.12,0,0,0,0,()=>t.ball(0.42,2828336,{rough:0.35,sy:0.6,seg:7}))});for(let e of[-1,1])t.g(-0.2,0.4,e*0.56,Math.PI/2,0,0,()=>t.cyl(0.4,0.4,0.08,le,{seg:10,y:-0.04,top:he}));for(let e of[-1,1])t.limb([0.8,0.55,e*0.35],[1.6,0.35,e*0.3],0.045,0.035,he,4)}],barrels:[(t)=>{let e=(n,i,s=0)=>t.g(n,s,i,0,0,0,()=>{t.cyl(0.28,0.34,0.36,ze,{seg:9}),t.g(0,0.36,0,0,0,0,()=>t.cyl(0.34,0.28,0.36,ze,{seg:9,top:he}));for(let r of[0.14,0.52])t.g(0,r,0,0,0,0,()=>t.cyl(0.34,0.345,0.07,mn,{seg:9}))});e(-0.35,0),e(0.35,0.15),e(0.02,-0.5)}],crates:[(t)=>{let e=(n,i,s,r,a)=>t.g(n,i,s,0,a,0,()=>{t.box(r,r,r,ze,{top:10122064});for(let o of[-1,1])t.g(0,0,o*r/2,0,0,0,()=>t.box(r+0.04,0.1,0.05,he)),t.g(0,r-0.1,o*r/2,0,0,0,()=>t.box(r+0.04,0.1,0.05,he)),t.g(o*r/2,0,0,0,0,0,()=>t.box(0.05,r,0.1,he))});e(-0.3,0,0,0.72,0.2),e(0.48,0,0.15,0.58,-0.3),e(-0.1,0.72,0,0.5,0.6)}],woodpile:[(t)=>{for(let e=0;e<3;e++)for(let n=0;n<4-e;n++)t.g(-0.45+n*0.3+e*0.15,0.16+e*0.26,-0.6,Math.PI/2,0,0,()=>t.cyl(0.155,0.155,1.2,6112307,{seg:7,top:12622438}))}],orepile:[(t)=>{for(let e=0;e<12;e++){let n=t.rng.range(0,Je),i=t.rng.range(0,0.9);t.g(Math.sin(n)*i,0.35*(1-i),Math.cos(n)*i,0,t.rng.range(0,6),0,()=>Ti(t,t.rng.range(0.22,0.42),t.rng.range(0.25,0.5),e%4?2894386:3881026,5))}}],well:[(t)=>{t.cyl(0.72,0.7,0.7,ti,{seg:10,flat:!0,top:1316895});for(let e of[-1,1])t.g(e*0.65,0.5,0,0,0,0,()=>t.box(0.12,1.6,0.12,le));t.g(0,1.55,0,0,0,0,()=>t.box(1.4,0.1,0.1,he)),t.g(0,0,0,0,0,0,()=>Dh(t,1.6,1.3,2,0.5,0.1,Ph,he))}],sign:[(t)=>{t.limb([0,0,0],[0,1.8,0],0.08,0.07,he,5),t.g(0.25,1.35,0.05,0,-0.25,0,()=>t.box(1,0.24,0.07,ze)),t.g(-0.2,1.02,0.05,0,0.35,0,()=>t.box(0.9,0.24,0.07,10122064))}],anvil:[(t)=>{t.cyl(0.32,0.3,0.45,he,{seg:7,top:ze}),t.g(0,0.45,0,0,0.4,0,()=>{t.box(0.32,0.18,0.24,mn),t.g(0,0.16,0,0,0,0,()=>t.box(0.72,0.17,0.27,5659238))})}],sled:[(t)=>{for(let e of[-1,1]){t.g(0,0.05,e*0.35,0,0,0,()=>t.box(1.7,0.07,0.07,ze)),t.limb([0.85,0.08,e*0.35],[1.15,0.4,e*0.35],0.04,0.04,ze,4);for(let n of[-0.5,0.3])t.g(n,0.1,e*0.35,0,0,0,()=>t.box(0.06,0.25,0.06,he))}t.g(0,0.34,0,0,0,0,()=>t.box(1.5,0.07,0.85,he)),t.g(-0.2,0.4,0,0,0.1,0,()=>t.box(0.9,0.35,0.6,7290676,{tx:0.85}))}],rowboat:[(t)=>{let e=[[-1.2,0.36],[-0.5,0.5],[0.4,0.48],[1.35,0.04]];for(let n=0;n<3;n++)for(let i of[-1,1]){let[s,r]=e[n],[a,o]=e[n+1],l=[s,0,i*r*0.6],c=[a,0,i*o*0.6],d=[a,0.5,i*o],u=[s,0.5,i*r];if(i>0)t.quad(l,c,d,u,7176070),t.quad(c,l,u,d,he);else t.quad(c,l,u,d,7176070),t.quad(l,c,d,u,he)}t.g(-1.2,0,0,0,0,0,()=>t.box(0.06,0.5,0.7,6122868)),t.g(0,0.02,0,0,0,0,()=>t.box(1.9,0.05,0.6,le));for(let n of[-0.6,0.3])t.g(n,0.32,0,0,0,0,()=>t.box(0.24,0.06,0.9,ze))}],column:[(t)=>{t.box(1,0.25,1,10131087),t.cyl(0.36,0.31,2.6,11117980,{y:0.25,seg:9}),t.g(0,2.85,0,0,0,0,()=>t.box(0.9,0.28,0.9,10131087))}],columnbroken:[(t)=>{t.box(1,0.25,1,10131087),t.cyl(0.36,0.34,1.1,11117980,{y:0.25,seg:9}),t.g(1.1,0.33,0.5,0,0.6,Math.PI/2,()=>t.cyl(0.33,0.33,0.9,11117980,{seg:9}))}],standing:[(t)=>{Ti(t,0.5,2.6,5263454,6,0.25),t.set({glow:0.7}),t.g(0.02,1.2,0.42,-0.1,0,0,()=>{t.box(0.06,0.6,0.05,7327960),t.box(0.3,0.06,0.05,7327960,{y:0.3})}),t.set({glow:0})}]};var P0=24;var Bo=(t)=>`#version 300 es
${t}
precision highp float; precision highp int; precision highp sampler2D;

uniform sampler2D uHeat; uniform sampler2D uTrail; uniform float uSize; uniform float uTime; uniform float uIndoor;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
vec4 heatAt(vec2 xz){ return texture(uHeat, xz/uSize); }
vec2 pix(vec2 xz){ return floor(xz*vec2(24.,24.*.66))/vec2(24.,24.*.66); }

in vec3 position; in vec3 normal; in vec4 color; in vec4 aux;
#ifdef INST
in vec4 iPos; in vec4 iPar; // xyz scale ; rot seed fade tint
#endif
#ifdef BONES
uniform mat4 uBones[28]; uniform vec4 uId;
#endif
uniform mat4 projectionMatrix, viewMatrix;
out vec3 vN; out vec4 vC; out vec3 vW; out vec4 vA; flat out vec4 vI;
void main(){
  vec3 p=position, n=normal;
#ifdef INST
  float c=cos(iPar.x), s=sin(iPar.x); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c);
  p=R*p*iPos.w; n=R*n;
  float w=aux.y*(sin(uTime*1.3+iPos.x*.7+iPos.z*.4+p.y*1.2)+.45*sin(uTime*3.1+iPos.x*1.9+p.x*3.))*.06; p.x+=w; p.z+=w*.4;
  p+=iPos.xyz; vI=vec4(iPar.y,iPar.z,iPar.w,0.);
#endif
#ifdef BONES
  mat4 B=uBones[int(aux.x+.5)]; p=(B*vec4(p,1.)).xyz; n=mat3(B)*n; vI=uId;
#endif
  vN=n; vC=color; vW=p; vA=aux; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,zo=(t)=>`#version 300 es
${t}
precision highp float; precision highp int; precision highp sampler2D;

uniform sampler2D uHeat; uniform sampler2D uTrail; uniform float uSize; uniform float uTime; uniform float uIndoor;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
vec4 heatAt(vec2 xz){ return texture(uHeat, xz/uSize); }
vec2 pix(vec2 xz){ return floor(xz*vec2(24.,24.*.66))/vec2(24.,24.*.66); }

layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
in vec3 vN; in vec4 vC; in vec3 vW; in vec4 vA; flat in vec4 vI;
#ifdef BONES
uniform vec4 uTintAdd; uniform vec4 uFrost; // frost amount, burn, flash, dissolve
#endif
void main(){
  vec3 N=normalize(vN); vec3 c=vC.rgb; float e=vC.a; vec4 H=heatAt(vW.xz);
  float dn=h21(floor(vW.xy*24.)+floor(vW.z*24.));
#ifdef INST
  if(vI.y<1. && h21(gl_FragCoord.xy)>vI.y) discard; // fade when hiding players
  if(vA.w>0.){ float g=smoothstep(.25,.95,H.a); if(h21(floor(vW.xy*9.)+floor(vW.z*9.))>g*1.05) discard; }
  if(vA.w>0.){ vec3 lq=floor(vW*vec3(8.,8.,8.)); float lf=h21(lq.xy+lq.z*3.7), l2=h21(floor(vW.xy*14.)+floor(vW.z*14.)*5.); N=normalize(N+vec3(lf-.5,l2*.6-.2,l2-.5)*1.15); c*=.74+.5*lf*l2+.14*lf; if(l2>.93) c*=1.25; }
  c*=.94+.12*dn; c=mix(c,c*vec3(1.08,.98,.9),fract(vI.x*7.3)-.3);
  float live=smoothstep(.2,.8,H.a);
  if(vA.y>0. && vA.w<=0.) c=mix(c*vec3(.86,.95,1.02),c*vec3(1.12,1.12,.8),live);
  float sn=vA.z*H.g*(1.-uIndoor); float up=N.y+.35*(vn(vW.xz*3.+vW.y*2.)-.5);
  float cap=step(1.-sn*.62,up*.98+.02)*step(.06,sn);
  c=mix(c,vec3(.86,.91,.97)-.05*dn,cap); e*=1.-cap*.0;
#endif
#ifdef BONES
  c=mix(c,vec3(.66,.82,.93)*(.75+.35*dn),uFrost.x*step(.45,uFrost.x*.6+N.y*.3+dn*.35));
  c=mix(c,uTintAdd.rgb,uTintAdd.a); if(uFrost.z>0.){ c=mix(c,vec3(1.),uFrost.z); e=max(e,uFrost.z*.8); }
  if(uFrost.w>0. && dn<uFrost.w) discard; e=max(e,uFrost.y*.25*dn);
#endif
  o0=vec4(c,e); o1=vec4(N*.5+.5,fract(vI.x*.6180339)*.95+.045);
}`,Ho=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; in vec3 normal; in vec4 splat; uniform mat4 projectionMatrix, viewMatrix; out vec3 vN; out vec3 vW; out vec4 vS;
void main(){ vN=normal; vW=position; vS=splat; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,Go=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;

uniform sampler2D uHeat; uniform sampler2D uTrail; uniform float uSize; uniform float uTime; uniform float uIndoor;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
vec4 heatAt(vec2 xz){ return texture(uHeat, xz/uSize); }
vec2 pix(vec2 xz){ return floor(xz*vec2(24.,24.*.66))/vec2(24.,24.*.66); }

layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
in vec3 vN; in vec3 vW; in vec4 vS;
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+31.7)); }
vec2 voro(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h22(i+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b-a); }
void main(){
  vec3 N=normalize(vN); vec2 q=pix(vW.xz); vec4 H=heatAt(q); float d=h21(floor(vW.xz*vec2(24.,24.*.66))); float n1=fb(q*.9), n2=vn(q*3.7), n3=vn(q*7.);
  float life=H.a, snow=H.g, temp=H.r, wet=H.b;
  // ground
  vec3 dead=mix(vec3(.36,.31,.22),vec3(.46,.41,.27),n2), lush=mix(vec3(.17,.31,.13),vec3(.36,.5,.17),smoothstep(.25,.75,n1*.6+n2*.4));
  vec3 soil=mix(vec3(.25,.18,.13),vec3(.34,.25,.17),n2); float gd=smoothstep(.2,.55,vS.a*1.1+n1*.35-.15);
  vec3 c=mix(soil,mix(dead,lush,smoothstep(.15,.7,life+ (n1-.5)*.5)),gd);
  c=mix(c,c*vec3(1.25,1.2,.9),step(.86,n3)*life);
  c=mix(c,mix(vec3(.2,.18,.15),vec3(.29,.26,.19),n2),smoothstep(.35,.7,vS.b+n1*.3-.1));
  float path=smoothstep(.35,.6,vS.r+(n2-.5)*.45); vec2 pv=voro(q*vec2(1.7,1.9)+n1*.6); float stn=step(.09,pv.y)*step(.38,h21(floor(q*.6)+pv.x*0.)+n1*.55-.12); vec3 cob=mix(vec3(.31,.245,.18),vec3(.38,.3,.22),step(.55,n2)); cob=mix(cob,mix(vec3(.43,.4,.38),vec3(.52,.48,.44),step(.2,pv.y))*(.9+.16*n3),stn); c=mix(c,cob,path);
  // rock faces, layered like slate
  float steep=smoothstep(.8,.62,N.y); float st=floor(vW.y*5.+n1*2.5); vec3 rk=mix(vec3(.27,.27,.32),vec3(.44,.42,.44),h21(vec2(st,3.))); rk=mix(rk,rk*.72,step(.8,fract(vW.y*5.+n1*2.5))); rk*=.88+.24*vn(vec2(vW.x+vW.z,vW.y*2.)*5.);
  float rock=max(steep,smoothstep(.45,.75,vS.g*.9+(n1-.5)*.4)*.9); c=mix(c,rk,rock);
  // snow with trodden trails
  float tr=texture(uTrail,vW.xz/uSize).r; float thr=.26+(n1-.5)*.34+(n2-.5)*.16+path*.16; float cover=smoothstep(thr-.03,thr+.03,snow*(1.-steep*1.05));
  vec2 e=vec2(1./24.,0.); float tx=texture(uTrail,(vW.xz+e.xy)/uSize).r-texture(uTrail,(vW.xz-e.xy)/uSize).r, tz=texture(uTrail,(vW.xz+e.yx*1.5)/uSize).r-texture(uTrail,(vW.xz-e.yx*1.5)/uSize).r;
  float packed=smoothstep(.15,.6,tr); float rip=sin((q.x*.55+q.y*1.25+n1*3.4)*3.6); vec3 sc=mix(vec3(.72,.79,.9),vec3(.83,.88,.95),smoothstep(.3,.62,n1)); sc=mix(sc,vec3(.9,.93,.97),step(.72,rip*.5+.5)*step(.48,n1)*.55); sc=mix(sc,vec3(.66,.74,.87),step(.965,n3)*.5); sc=mix(sc,vec3(.62,.7,.83),packed*.75); sc=mix(sc,vec3(.6,.69,.84),smoothstep(.3,.8,wet)*.45);
  float spark=step(.9965,h21(floor(vW.xz*24.)+floor(uTime*.7+d*6.)*0.13)); float edge=cover*(1.-smoothstep(thr+.02,thr+.12,snow));
  c=mix(c*(1.-.35*smoothstep(.2,.9,wet)*(1.-cover)),sc,cover*(1.-packed*.18*step(.5,n3))); c=mix(c,vec3(.68,.77,.9),edge*.6);
  float dx=fb((q+vec2(.25,0.))*.35)-fb((q-vec2(.25,0.))*.35), dz=fb((q+vec2(0.,.25))*.35)-fb((q-vec2(0.,.25))*.35);
  N=normalize(N-cover*vec3(dx,0.,dz)*2.2+cover*vec3(tx,0.,tz)*1.3+vec3(n2-.5,0.,n3-.5)*.1*(1.-cover));
  // scorched, glowing ground
  float hot=smoothstep(.78,1.,temp); c=mix(c,vec3(.12,.09,.08),hot*.7*step(.4,n3));
  o0=vec4(c,cover*spark*.8+hot*step(.72,n3)*.35); o1=vec4(N*.5+.5,0.);
}`,Wo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,ko=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;

uniform sampler2D uHeat; uniform sampler2D uTrail; uniform float uSize; uniform float uTime; uniform float uIndoor;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
vec4 heatAt(vec2 xz){ return texture(uHeat, xz/uSize); }
vec2 pix(vec2 xz){ return floor(xz*vec2(24.,24.*.66))/vec2(24.,24.*.66); }

layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
in vec3 vW; uniform vec4 uBeast[14]; uniform float uBeastOn;
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+31.7)); }
vec2 voro(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h22(i+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b-a); }
void main(){
  vec2 q=pix(vW.xz); vec4 H=heatAt(q); float ice=H.b, n1=fb(q*.5), n2=vn(q*3.); float m=smoothstep(.3,.36,ice+(n2-.5)*.18);
  vec3 N=vec3(0.,1.,0.); float e=0.;
  // ice: deep teal with cracks, bubbles, blown snow
  vec2 v1=voro(q*.23+n1*.5), v2=voro(q*.9+3.); vec3 c=mix(vec3(.16,.32,.42),vec3(.33,.53,.62),smoothstep(.3,.75,n1)); c=mix(c,vec3(.2,.38,.49),step(.5,vn(q*vec2(.35,1.4)))*.5);
  float weak=smoothstep(.85,.4,ice); float cr=max(step(v1.y,.028),step(v2.y,.04)*max(.35*step(.55,n1),weak)); c=mix(c,vec3(.72,.86,.92),cr*.8); c=mix(c,vec3(.1,.22,.32),weak*.5*(1.-cr));
  c=mix(c,vec3(.6,.76,.84),step(.93,vn(q*5.))*step(.5,n1)*.5);
  float bs=smoothstep(.5,.62,fb(q*vec2(.13,.21)+9.)+ (n2-.5)*.16)*H.g; c=mix(c,vec3(.83,.88,.95),bs*.92*(1.-smoothstep(.15,.6,texture(uTrail,vW.xz/uSize).r)*.7));
  if(uBeastOn>0.){ float s=1e3; float eg=0.; for(int i=0;i<14;i++){ float d=length((q-uBeast[i].xy)*vec2(1.,1.))-uBeast[i].z; s=min(s,d); eg=max(eg,uBeast[i].w*smoothstep(1.4,0.,length(q-uBeast[i].xy)-uBeast[i].z*.2)); }
    float sh=smoothstep(.5,-.5,s+(n2-.5)*.5)*uBeastOn; c=mix(c,vec3(.03,.07,.12),sh*.85*(1.-bs*.7)); c=mix(c,vec3(1.,.45,.12),eg*sh*.6); e=eg*sh*.4; }
  // open water
  float w=sin(q.x*1.1+uTime*1.1+n1*6.)*.5+sin(q.y*1.9-uTime*.9+n2*2.)*.5; vec3 wc=mix(vec3(.035,.1,.16),vec3(.07,.17,.24),smoothstep(-.2,.5,w)); wc=mix(wc,vec3(.45,.62,.7),step(.93,w*.5+.5*vn(q*vec2(1.4,4.)+uTime*.35))*.8);
  float rim=m*(1.-smoothstep(.36,.46,ice+(n2-.5)*.18)); c=mix(wc,c,m); c=mix(c,vec3(.85,.94,.98),rim*.85); N=normalize(vec3((n2-.5)*.12*(1.-m),1.,(vn(q*2.+uTime*.3)-.5)*.2*(1.-m)));
  o0=vec4(c,e); o1=vec4(N*.5+.5,m>.5?.012:.02);
}`,Vo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;

uniform sampler2D uHeat; uniform sampler2D uTrail; uniform float uSize; uniform float uTime; uniform float uIndoor;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
vec4 heatAt(vec2 xz){ return texture(uHeat, xz/uSize); }
vec2 pix(vec2 xz){ return floor(xz*vec2(24.,24.*.66))/vec2(24.,24.*.66); }

in vec3 position; in vec4 iG; in float iK; uniform mat4 projectionMatrix, viewMatrix; uniform vec4 uPush[8]; out vec2 vU; flat out vec4 vK; out vec3 vW;
void main(){
  vec4 H=textureLod(uHeat,iG.xz/uSize,0.); float life=H.a, bury=H.g*.62; float r=fract(iK*13.7); float k=mix(.5,1.1,life)*mix(.75,1.25,r)*step(fract(iK*3.1),.3+life*.75);
  float tr=textureLod(uTrail,iG.xz/uSize,0.).r; k*=1.-.65*tr;
  vec3 p=vec3(position.x*.34*(.6+.4*k),position.y*.62*k-bury*.36,0.); float sw=(sin(uTime*1.7+iG.x*.8+iG.z*.5)*.09+sin(uTime*4.1+iG.x*2.)*.03)*position.y; vec2 push=vec2(0.); for(int i=0;i<8;i++){ vec2 d=iG.xz-uPush[i].xy; float l=length(d); push+=uPush[i].z*d/(l+.05)*smoothstep(uPush[i].w,0.,l); }
  p.x+=sw+push.x*position.y*.4; p.z+=push.y*position.y*.35; p.y*=1.-min(.5,length(push)*.4);
  vU=vec2(position.x+.5,position.y); vK=vec4(iK,life,H.g,r); vW=iG.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(iG.xyz+p,1.);
}`,Xo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
in vec2 vU; flat in vec4 vK; in vec3 vW; float h1(float n){ return fract(sin(n*91.7)*4375.5); }
void main(){
  float b=floor(vU.x*8.), id=h1(b+vK.x*57.), ht=.35+.65*id; float x=abs(fract(vU.x*8.)-.5); if(vU.y>ht || x>.5*(1.-vU.y/ht*.6)+.02 || id<.22) discard;
  float t=vU.y/ht; vec3 dry=mix(vec3(.33,.27,.17),vec3(.62,.54,.34),t), g=mix(vec3(.13,.26,.11),mix(vec3(.4,.56,.18),vec3(.5,.62,.24),vK.w),t); vec3 c=mix(dry,g,smoothstep(.25,.65,vK.y)); float e=0.;
  if(vK.y>.6 && fract(vK.x*29.)<.13 && id>.72 && t>.66){ float f=fract(vK.x*101.); c=f<.35?vec3(.93,.9,.96):f<.6?vec3(.95,.75,.25):f<.8?vec3(.72,.45,.85):vec3(.9,.42,.4); }
  o0=vec4(c,e); o1=vec4(vec3(0.,.94,.33)*.5+.5,0.);
}`,es=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`,L0=40,qo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vU; layout(location=0) out vec4 o; layout(location=1) out vec4 ob;
uniform sampler2D g0,g1,gD,uSh; uniform mat4 uInv,uShM; uniform vec2 uPx; uniform vec3 uSun,uSunC,uSky,uGnd,uFog; uniform vec4 uL[40]; uniform vec4 uLC[40]; uniform int uLN; uniform float uTime,uShOn,uFogK,uNight; uniform vec4 uFocus;
float bay(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.; }
vec3 wpos(vec2 u,float d){ vec4 p=uInv*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
float shadow(vec3 w,vec3 N){ vec4 s=uShM*vec4(w+N*.05,1.); vec3 p=s.xyz*.5+.5; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return 1.; return step(p.z-.0012,texture(uSh,p.xy).r); }
void main(){
  ivec2 I=ivec2(gl_FragCoord.xy); vec4 A=texelFetch(g0,I,0),B=texelFetch(g1,I,0); float d=texelFetch(gD,I,0).r; vec3 w=wpos(vU,d); vec3 N=normalize(B.xyz*2.-1.); float by=bay(gl_FragCoord.xy);
  // outlines from ids, depth and creases
  float ln=0.,hi=0.; ivec2 O[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1)); ivec2 mx=textureSize(g0,0)-1;
  for(int i=0;i<4;i++){ ivec2 J=clamp(I+O[i],ivec2(0),mx); float dd=texelFetch(gD,J,0).r; vec4 b=texelFetch(g1,J,0); float dz=(dd-d); 
    if(B.a>.03 && abs(b.a-B.a)>.003 && dz>.00004) ln=1.; else if(B.a>.03 && dz>.0011) ln=max(ln,.8);
    vec3 n=b.xyz*2.-1.; if(abs(b.a-B.a)<.003 && B.a>.03 && dot(n,N)<.75 && dz>-.0004 && n.y<N.y) hi=max(hi,.6); }
  vec3 alb=A.rgb*A.rgb; // to linear-ish
  float ndl=dot(N,uSun); float sh=uShOn>.5?shadow(w,N):1.; float s=ndl*.85+.15; s=clamp(s,0.,1.); s=floor(s*5.+.3+by*.4)/5.; s*=sh;
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5); vec3 L=amb+uSunC*s; vec3 P=vec3(0.);
  for(int i=0;i<uLN;i++){ vec3 v=uL[i].xyz-w; float r=uL[i].w; float l=length(v*vec3(1.,.8,1.)); if(l>r) continue; float a=1.-l/r; a*=a; float nl=clamp(dot(N,v/max(length(v),.01))*.7+.42,0.,1.); P+=uLC[i].rgb*(a*nl*(1.+a*1.6)); }
  float pl=max(P.r,max(P.g,P.b)); if(pl>.001){ float qn=6.; float ql=floor(sqrt(pl)*qn+by*.8)/qn; P*=ql*ql/pl; } L+=P;
  vec3 c=alb*L; c+=alb*hi*.35*(L+.2); c=mix(c,c*vec3(.2,.18,.28),ln*.82*(1.-A.a)); c=mix(c,alb*2.1+vec3(.12,.06,.0)*A.a,A.a);
  float fog=uFogK*smoothstep(0.,1.,length((w.xz-uFocus.xz)*vec2(.8,1.))/uFocus.w-.35); c=mix(c,uFog,clamp(fog,0.,.85));
  o=vec4(c,1.); vec3 br=max(c-.75,0.)*.9+c*A.a*.35; ob=vec4(br,1.);
}`,Yo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 uD; void main(){ vec3 c=texture(t,vU).rgb*.227; c+=(texture(t,vU+uD*1.38).rgb+texture(t,vU-uD*1.38).rgb)*.316; c+=(texture(t,vU+uD*3.23).rgb+texture(t,vU-uD*3.23).rgb)*.07; o=vec4(c,1.); }`,Zo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vU; out vec4 o; uniform sampler2D t,b; uniform float uTime,uNight,uCold,uFade; uniform vec3 uHurt; uniform vec2 uPx;
float bay(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.-.5; }
void main(){
  vec3 c=texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb+texture(b,vU).rgb*.85; float mxx=max(max(c.r,c.g),c.b); float tm=mxx<.55?mxx:.55+.45*(1.-exp(-(mxx-.55)/.45)); c*=tm/max(mxx,1e-4); c=mix(c,vec3(tm),smoothstep(1.4,5.,mxx)*.6); c=pow(max(c,0.),vec3(.5));
  float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,1.12); c=mix(c*vec3(.93,.97,1.1),c*vec3(1.06,1.,.92),smoothstep(.2,.8,l)); c=c*c*(3.-2.*c)*.35+c*.65;
  vec2 v=(vU-.5)*vec2(1.05,1.); float vg=dot(v,v); c*=1.-vg*.55; c=mix(c,c*vec3(.75,.88,1.12)+vec3(.02,.05,.09),clamp(uCold*vg*3.2,0.,.8)); c=mix(c,uHurt,clamp(max(uHurt.r,uHurt.b)*vg*1.6,0.,.7));
  c=floor(c*40.+bay(gl_FragCoord.xy)*.55+.5)/40.; o=vec4(c*uFade,1.);
}`,Jo=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec4 uR; void main(){ o=vec4(texture(t,uR.xy+vU*uR.zw).rgb,1.); }`,D0=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; in vec4 iP; in vec4 iC; in vec4 iS; uniform mat4 projectionMatrix, viewMatrix; uniform vec2 uPx; out vec2 vU; flat out vec4 vC; flat out vec4 vS; out float vZ;
void main(){ vec4 c=projectionMatrix*viewMatrix*vec4(iP.xyz,1.); vec2 px=iP.w*vec2(iS.x,1.)*position.xy; float a=iS.y; px=vec2(px.x*cos(a)-px.y*sin(a),px.x*sin(a)+px.y*cos(a)); vec2 base=floor((c.xy*.5+.5)/uPx)+.5; c.xy=((base+px)*uPx)*2.-1.; vU=position.xy; vC=iC; vS=iS; vZ=c.z*.5+.5; gl_Position=c; }`,N0=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vU; flat in vec4 vC; flat in vec4 vS; in float vZ; layout(location=0) out vec4 o; layout(location=1) out vec4 ob; uniform sampler2D gD; uniform float uTime;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
void main(){
  if(texelFetch(gD,ivec2(gl_FragCoord.xy),0).r<vZ-.0004) discard; int k=int(vS.z+.5); vec3 c=vC.rgb; float a=vC.a, glow=vS.w; vec2 u=vU*2.;
  if(k==1){ if(dot(u,u)>1.) discard; }                                     // disc
  else if(k==2){ float r=length(u); if(r>1.||r<1.-.28*max(.2,a)) discard; }  // ring
  else if(k==3){ float n=vn(vec2(vU.x*4.+vS.y*9.,vU.y*3.-uTime*2.4)+iTime()); float y=vU.y+.5; float w=(1.-y)*.62+.06; float f=1.-abs(u.x)/max(w,.02)*.5-y*.75+(n-.5)*.9; if(f<.18) discard; c=f>.78?vec3(1.6,1.35,.75):f>.5?vec3(1.5,.75,.2):f>.3?vec3(1.15,.33,.08):vec3(.5,.1,.06); c*=mix(vec3(1.),vC.rgb,.0); a=1.; } // flame
  else if(k==4){ float r=length(u), n=vn(vU*5.+vS.y*7.+uTime*.3); if(r+n*.55>1.12) discard; if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)>.5 && a<.55) discard; } // smoke, dithered
  else if(k==5){ float an=atan(u.x,-u.y), r=length(u); if(r>1.||r<.52+.38*abs(an)/2.2||abs(an)>1.9) discard; } // slash crescent
  o=vec4(c,a); ob=vec4(c*glow,a);
}`.replace("+iTime()","");var{PPM:U0,MAXL:Ko}=$o,ei=(t,e,n,i={})=>new ys({uniforms:n,vertexShader:t.replace(`#version 300 es
`,""),fragmentShader:e.replace(`#version 300 es
`,""),glslVersion:ps,...i});class Qo{canvas;gl;scene=new gi;cam=new $n;sunCam=new $n;elev=0.72;scale=3;lw=640;lh=360;zoom=1;quality=2;focus={x:128,y:0,z:240};sub={x:0,y:0};rtG;rtL;rtB1;rtB2;rtF;rtS;rtT;quad=new Oe(new Fe);qs=new gi;qc=new $n(-1,1,1,-1,0,1);mLight;mBlur;mGrade;mBlit;world;heatTex;heatData;lights=[];env={sun:new z(-0.5,0.62,0.42),sunC:new kt(1,1,1),sky:new kt,gnd:new kt,fog:new kt,fogK:0.5,night:0,cold:0,fade:1,hurt:new z};mapGroup=new On;insts=new Map;buckets=new Map;lastCull={x:1e9,z:1e9,w:0};map;fades=new Float32Array(0);hidden=new Set;waterMat;grassMat;grass=[];chunks=[];actors=new On;fx=new gi;stampScene=new gi;stampCam=new $n(0,1,0,1,-1,1);stats={draws:0,tris:0};constructor(t){this.canvas=t;this.gl=new No({canvas:t,antialias:!1,alpha:!1,powerPreference:"high-performance",stencil:!1,depth:!1}),this.gl.autoClear=!1,this.gl.outputColorSpace=fs,this.gl.info.autoReset=!1,Gt.enabled=!1,this.heatData=new Uint8Array(4),this.heatTex=new Ji(this.heatData,1,1),this.rtT=new Me(2048,2048,{format:rr,type:Ye,depthBuffer:!1,minFilter:ye,magFilter:ye}),this.world={uHeat:{value:this.heatTex},uTrail:{value:this.rtT.texture},uSize:{value:256},uTime:{value:0},uIndoor:{value:0}},this.rtS=new Me(2048,2048,{depthTexture:new pn(2048,2048,dn)}),this.quad.geometry.setAttribute("position",new me([-1,-1,0,3,-1,0,-1,3,0],3)),this.quad.frustumCulled=!1,this.qs.add(this.quad);let e=()=>Array.from({length:Ko},()=>new $t);this.mLight=ei(es,qo,{g0:{value:null},g1:{value:null},gD:{value:null},uSh:{value:this.rtS.depthTexture},uInv:{value:new Qt},uShM:{value:new Qt},uPx:{value:new Wt},uSun:{value:this.env.sun},uSunC:{value:this.env.sunC},uSky:{value:this.env.sky},uGnd:{value:this.env.gnd},uFog:{value:this.env.fog},uL:{value:e()},uLC:{value:e()},uLN:{value:0},uTime:this.world.uTime,uShOn:{value:1},uFogK:{value:0},uNight:{value:0},uFocus:{value:new $t}},{depthTest:!1,depthWrite:!1}),this.mBlur=ei(es,Yo,{t:{value:null},uD:{value:new Wt}},{depthTest:!1,depthWrite:!1}),this.mGrade=ei(es,Zo,{t:{value:null},b:{value:null},uTime:this.world.uTime,uNight:{value:0},uCold:{value:0},uFade:{value:1},uHurt:{value:this.env.hurt},uPx:{value:new Wt}},{depthTest:!1,depthWrite:!1}),this.mBlit=ei(es,Jo,{t:{value:null},uR:{value:new $t(0,0,1,1)}},{depthTest:!1,depthWrite:!1}),this.scene.add(this.mapGroup,this.actors),this.scene.matrixWorldAutoUpdate=!0,this.resize()}resize(){let t=window.devicePixelRatio||1,e=Math.max(2,Math.round(innerWidth*t)),n=Math.max(2,Math.round(innerHeight*t)),i=innerHeight<480?300:360;if(this.scale=Math.max(1,Math.round(n/i)),e/this.scale>1100)this.scale=Math.ceil(e/1100);this.gl.setPixelRatio(1),this.gl.setSize(e,n,!1),this.canvas.style.width=innerWidth+"px",this.canvas.style.height=innerHeight+"px",this.lw=Math.ceil(e/this.scale)+2,this.lh=Math.ceil(n/this.scale)+2;for(let o of[this.rtG,this.rtL,this.rtB1,this.rtB2,this.rtF])o?.dispose();let s={minFilter:Ue,magFilter:Ue};this.rtG=new Me(this.lw,this.lh,{count:2,...s,depthTexture:new pn(this.lw,this.lh,dn)}),this.rtL=new Me(this.lw,this.lh,{count:2,...s,type:Ze,depthBuffer:!1}),this.rtL.textures[1].minFilter=this.rtL.textures[1].magFilter=ye;let r=this.lw>>1,a=this.lh>>1;for(let o of["rtB1","rtB2"])this[o]=new Me(r,a,{type:Ze,depthBuffer:!1,minFilter:ye,magFilter:ye});this.rtF=new Me(this.lw,this.lh,{...s,depthBuffer:!1}),this.lastCull.x=1e9}get ppm(){return U0*this.zoom}project(t,e,n){let i=this.ppm,s=(t-this.focus.x)*i,r=((n-this.focus.z)*Math.sin(this.elev)-(e-this.focus.y)*Math.cos(this.elev))*i,a=this.scale/(window.devicePixelRatio||1);return[innerWidth/2+s*a,innerHeight/2+r*a]}unproject(t,e,n=this.focus.y){let i=this.scale/(window.devicePixelRatio||1),s=this.ppm;return[this.focus.x+(t-innerWidth/2)/i/s,this.focus.z+((e-innerHeight/2)/i/s+(n-this.focus.y)*Math.cos(this.elev))/Math.sin(this.elev)]}viewW(){return this.lw/this.ppm}viewH(){return this.lh/this.ppm/Math.sin(this.elev)}setMap(t,e){this.map=t,this.heatTex.dispose(),this.heatData=e,this.heatTex=new Ji(e,t.size,t.size,fn),this.heatTex.minFilter=this.heatTex.magFilter=ye,this.heatTex.needsUpdate=!0,this.world.uHeat.value=this.heatTex,this.world.uSize.value=t.size,this.world.uIndoor.value=t.indoor?1:0,this.stampCam.left=0,this.stampCam.right=t.size,this.stampCam.top=t.size,this.stampCam.bottom=0,this.stampCam.updateProjectionMatrix(),this.gl.setRenderTarget(this.rtT),this.gl.setClearColor(0,1),this.gl.clear(),this.mapGroup.traverse((n)=>{if(n instanceof Oe)n.geometry.dispose()}),this.mapGroup.clear(),this.insts.clear(),this.buckets.clear(),this.grass=[],this.chunks=[],this.buildTerrain(t),this.buildProps(t),this.lastCull.x=1e9}buildTerrain(t){let e=ei(Ho,Go,this.world),n=t.hn;this.waterMat=ei(Wo,ko,{...this.world,uBeast:{value:Array.from({length:14},()=>new $t)},uBeastOn:{value:0}}),this.grassMat=ei(Vo,Xo,{...this.world,uPush:{value:Array.from({length:8},()=>new $t)}},{side:qe});let s=new bi(5),r=new Fe;r.setAttribute("position",new me([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0],3)),r.setIndex([0,1,2,0,2,3]);let a=(o,l,c)=>{let d=(x,y)=>t.hgt[Kn(y,0,n-1)*n+Kn(x,0,n-1)],u=d(o+1,l)-d(o-1,l),h=d(o,l+1)-d(o,l-1),f=Math.hypot(u,1,h);c.push(-u/f,1/f,-h/f)};for(let o=0;o<n-1;o+=32)for(let l=0;l<n-1;l+=32){let c=[],d=[],u=[],h=[],f=Math.min(32,n-1-l),x=Math.min(32,n-1-o),y=!1;for(let T=0;T<=x;T++)for(let b=0;b<=f;b++){let p=l+b,M=o+T,C=M*n+p,I=t.hgt[C];if(I>-1.8)y=!0;c.push(p/re,I,M/re),a(p,M,d);for(let P=0;P<4;P++)u.push(t.splat[C*4+P])}for(let T=0;T<x;T++)for(let b=0;b<f;b++){let p=T*(f+1)+b,M=p+1,C=p+f+1,I=C+1,P=c[p*3+1],G=c[M*3+1],N=c[C*3+1],U=c[I*3+1];if(Math.abs(P-U)<Math.abs(G-N))h.push(p,C,I,p,I,M);else h.push(p,C,M,M,C,I)}let m=new Fe;m.setAttribute("position",new me(c,3)),m.setAttribute("normal",new me(d,3)),m.setAttribute("splat",new Yi(u,4,!0)),m.setIndex(h);let g=(l+f/2)/re,S=(o+x/2)/re;if(y){let T=new Oe(m,e);T.frustumCulled=!1,this.mapGroup.add(T),this.chunks.push({m:T,x:g,z:S})}let A=[],w=[];for(let T=o/re;T<(o+x)/re;T++)for(let b=l/re;b<(l+f)/re;b++){let p=!1;for(let C=-1;C<=1&&!p;C++)for(let I=-1;I<=1;I++)if(t.isWater(b+I,T+C))p=!0;if(!p)continue;let M=A.length/3;A.push(b,0,T,b+1,0,T,b+1,0,T+1,b,0,T+1),w.push(M,M+2,M+1,M,M+3,M+2)}if(w.length){let T=new Fe;T.setAttribute("position",new me(A,3)),T.setIndex(w);let b=new Oe(T,this.waterMat);b.frustumCulled=!1,this.mapGroup.add(b),this.chunks.push({m:b,x:g,z:S})}if(!t.indoor){let T=[],b=[];for(let p=0;p<f*x/1.15;p++){let M=(l+s.next()*f)/re,C=(o+s.next()*x)/re,I=Math.round(C*re)*n+Math.round(M*re),P=t.splat[I*4+3]/255,G=t.bed(M,C);if(G<0.12||s.next()>P*1.15||t.splat[I*4+1]>170)continue;T.push(M,G,C,1),b.push(s.next())}if(b.length){let p=new Ms;p.index=r.index,p.setAttribute("position",r.getAttribute("position")),p.setAttribute("iG",new _i(new Float32Array(T),4)),p.setAttribute("iK",new _i(new Float32Array(b),1)),p.instanceCount=b.length;let M=new Oe(p,this.grassMat);M.frustumCulled=!1,M.layers.set(1),this.mapGroup.add(M),this.grass.push({m:M,x:g,z:S})}}}}propGeo=new Map;geoFor(t){let e=this.propGeo.get(t);if(!e){let n=Lr[t];if(!n)return console.warn("no prop",t),[];e=n.map((i,s)=>{let r=new Uo(s*31+7);return i(r),r.geo()}),this.propGeo.set(t,e)}return e}buildProps(t){this.fades=new Float32Array(t.props.length).fill(1),this.hidden.clear();let e=new Map;t.props.forEach((n,i)=>{let s=(n.z>>4)*64+(n.x>>4);(this.buckets.get(s)??this.buckets.set(s,[]).get(s)).push(i);let r=n.t+"#"+n.seed%(Lr[n.t]?.length??1);e.set(r,(e.get(r)??0)+1)}),this.propMat??=ei(Bo("#define INST"),zo("#define INST"),this.world,{side:qe});for(let[n,i]of e){let[s,r]=n.split("#"),a=this.geoFor(s)[+r];if(!a)continue;let o=Math.min(i,420),l=new Ms;for(let x of["position","normal","color","aux"])l.setAttribute(x,a.getAttribute(x));let c=new Float32Array(o*4),d=new Float32Array(o*4),u=new _i(c,4),h=new _i(d,4);u.setUsage(dr),h.setUsage(dr),l.setAttribute("iPos",u),l.setAttribute("iPar",h),l.instanceCount=0;let f=new Oe(l,this.propMat);f.frustumCulled=!1,this.mapGroup.add(f),this.insts.set(n,{mesh:f,geo:l,pos:c,par:d,ap:u,aq:h,n:0})}}propMat;invalidate(){this.lastCull.x=1e9}cull(){let t=this.focus,e=this.viewW()/2+5,n=this.viewH()/2,i=jt(t.x-this.lastCull.x,t.z-this.lastCull.z)>1||Math.abs(e-this.lastCull.w)>0.5;for(let l of this.chunks)l.m.visible=Math.abs(l.x-t.x)<e+13&&l.z-t.z>-n-14&&l.z-t.z<n+22;for(let l of this.grass)l.m.visible=Math.abs(l.x-t.x)<e+6&&l.z-t.z>-n-9&&l.z-t.z<n+13;if(!i)return;this.lastCull={x:t.x,z:t.z,w:e};for(let l of this.insts.values())l.n=0;let s=t.x-e-4>>4,r=t.x+e+4>>4,a=t.z-n-5>>4,o=t.z+n+13>>4;for(let l=a;l<=o;l++)for(let c=s;c<=r;c++)for(let d of this.buckets.get(l*64+c)??[]){if(this.hidden.has(d))continue;let u=this.map.props[d],h=this.insts.get(u.t+"#"+u.seed%(Lr[u.t]?.length??1));if(!h||h.n*4>=h.pos.length)continue;let f=h.n++*4;h.pos[f]=u.x,h.pos[f+1]=u.y??this.map.bed(u.x,u.z)-0.04,h.pos[f+2]=u.z,h.pos[f+3]=u.s,h.par[f]=u.r,h.par[f+1]=1+u.seed%251,h.par[f+2]=this.fades[d],h.par[f+3]=0}for(let l of this.insts.values())l.geo.instanceCount=l.n,l.mesh.visible=l.n>0,l.ap.needsUpdate=l.aq.needsUpdate=!0}updateFades(t,e){let n=!1,i=new Set,s=Math.cos(this.elev)/Math.sin(this.elev);for(let r of t)for(let a=r.z-2>>4;a<=r.z+12>>4;a++)for(let o=r.x-4>>4;o<=r.x+4>>4;o++)for(let l of this.buckets.get(a*64+o)??[]){let c=this.map.props[l],d=F0[c.t];if(!d)continue;let u=c.z+(c.bz??0)-r.z,h=Math.abs(c.x-r.x);if(u>-0.2&&u<d[0]*c.s*s*0.95+(c.bz??0)&&h<d[1]*c.s+0.4)i.add(l)}for(let r of this.fading)if(!i.has(r)){if(this.fades[r]=Math.min(1,this.fades[r]+e*4),n=!0,this.fades[r]>=1)this.fading.delete(r)}for(let r of i){this.fading.add(r);let a=Math.max(0.32,this.fades[r]-e*5);if(a!==this.fades[r])this.fades[r]=a,n=!0}if(n)this.lastCull.x=1e9}fading=new Set;pass(t,e){this.quad.material=t,this.gl.setRenderTarget(e),this.gl.render(this.qs,this.qc)}render(t){let e=this.gl,n=this.ppm,i=Math.sin(this.elev),s=Math.cos(this.elev);e.info.reset(),this.world.uTime.value=t%3600;let r=this.focus.x*n,a=(this.focus.z*i-this.focus.y*s)*n,o=Math.round(r),l=Math.round(a);this.sub.x=r-o,this.sub.y=a-l;let c=o/n,d=l/n,u=90,h=this.cam;h.left=-this.lw/2/n,h.right=this.lw/2/n,h.top=this.lh/2/n,h.bottom=-this.lh/2/n,h.near=1,h.far=u*2,h.updateProjectionMatrix();let f=d/i;h.position.set(c,u*i,f+u*s),h.rotation.set(-this.elev,0,0),h.updateMatrixWorld(!0),h.layers.enableAll(),this.cull();let x=this.env.sun.normalize(),y=this.env.sunC.r+this.env.sunC.g+this.env.sunC.b>0.05&&this.quality>0;if(y){let I=this.sunCam,P=Math.max(this.viewW()/2+5,this.viewH()/2+8);I.left=-P,I.right=P,I.top=P,I.bottom=-P,I.near=1,I.far=140,I.updateProjectionMatrix();let G=P*2/2048,N=new z(1,0,0),U=new z().crossVectors(x,N).normalize();N.crossVectors(U,x).normalize();let q=new z(c,this.focus.y,this.focus.z+1),K=Math.round(q.dot(N)/G)*G,O=Math.round(q.dot(U)/G)*G,tt=q.dot(x),k=new z().addScaledVector(N,K).addScaledVector(U,O).addScaledVector(x,tt);I.position.copy(k).addScaledVector(x,70),I.up.copy(U),I.lookAt(k),I.updateMatrixWorld(!0),I.layers.set(0),e.setRenderTarget(this.rtS),e.setClearColor(0,1),e.clear(),e.render(this.scene,I),this.mLight.uniforms.uShM.value.multiplyMatrices(I.projectionMatrix,I.matrixWorldInverse)}e.setRenderTarget(this.rtG),e.setClearColor(658708,0),e.clear(),e.render(this.scene,h);let m=this.lights,g=this.viewW()/2,S=this.viewH()/2,A=m.filter((I)=>Math.abs(I.x-c)<g+I.r&&Math.abs(I.z-this.focus.z)<S+I.r+2);if(A.length>Ko)A.sort((I,P)=>(P.pr??0)-(I.pr??0)||jt(I.x-c,I.z-this.focus.z)-jt(P.x-c,P.z-this.focus.z));let w=Math.min(Ko,A.length),T=this.mLight.uniforms;for(let I=0;I<w;I++){let P=A[I];T.uL.value[I].set(P.x,P.y,P.z,P.r),T.uLC.value[I].set(P.c[0],P.c[1],P.c[2],0)}T.uLN.value=w,T.g0.value=this.rtG.textures[0],T.g1.value=this.rtG.textures[1],T.gD.value=this.rtG.depthTexture,T.uInv.value.multiplyMatrices(h.matrixWorld,h.projectionMatrixInverse),T.uShOn.value=y?1:0,T.uFogK.value=this.env.fogK,T.uFocus.value.set(this.focus.x,this.focus.y,this.focus.z,Math.max(g,S)),T.uNight.value=this.env.night,this.pass(this.mLight,this.rtL),this.onFx?.(this.rtG.depthTexture,1/this.lw,1/this.lh),e.setRenderTarget(this.rtL),e.render(this.fx,h);let b=this.mBlur.uniforms;b.t.value=this.rtL.textures[1],b.uD.value.set(1.5/this.rtB1.width,0),this.pass(this.mBlur,this.rtB1),b.t.value=this.rtB1.texture,b.uD.value.set(0,1.5/this.rtB1.height),this.pass(this.mBlur,this.rtB2),b.t.value=this.rtB2.texture,b.uD.value.set(3.5/this.rtB1.width,0),this.pass(this.mBlur,this.rtB1),b.t.value=this.rtB1.texture,b.uD.value.set(0,3.5/this.rtB1.height),this.pass(this.mBlur,this.rtB2);let p=this.mGrade.uniforms;p.t.value=this.rtL.textures[0],p.b.value=this.rtB2.texture,p.uNight.value=this.env.night,p.uCold.value=this.env.cold,p.uFade.value=this.env.fade,this.pass(this.mGrade,this.rtF);let M=this.canvas.width/this.scale/this.lw,C=this.canvas.height/this.scale/this.lh;this.mBlit.uniforms.t.value=this.rtF.texture,this.mBlit.uniforms.uR.value.set((1-M)/2+this.sub.x/this.lw,(1-C)/2-this.sub.y/this.lh,M,C),this.pass(this.mBlit,null),this.stats.draws=e.info.render.calls,this.stats.tris=e.info.render.triangles}onFx;stamp(){this.gl.setRenderTarget(this.rtT),this.gl.render(this.stampScene,this.stampCam)}}var F0={pine:[5.6,1.3],birch:[4.6,1.5],apple:[3,1.5],deadtree:[3.4,1],house:[4.6,3.6],house2:[4.2,3.2],longhouse:[5,4.6],cottage:[3.6,2.8],lodge:[4.2,3.4],boathouse:[4.2,3.4],shed:[2.8,2.2],minehead:[3.8,3.4],belltower:[8.5,2.6],watchtower:[7.4,2.2],greathearth:[3.4,1.8],column:[3.1,0.7],standing:[2.6,0.7],palisade:[2,0.9]};var In=new Qo(document.getElementById("view")),kn=Ch(),Rs=new Uint8Array(262144),Nh=(t)=>{for(let e=0;e<256;e++)for(let n=0;n<256;n++){let i=0;for(let r of kn.hearths)if(t.includes(r.id))i=Math.max(i,ce(r.r,r.r*0.55,jt(n-r.x,e-r.z)+(An(n/5,e/5,3)-0.5)*6));let s=(e*256+n)*4;Rs[s]=60+i*120,Rs[s+1]=Wn(0.95-i*1.2)*255,Rs[s+2]=kn.water[e*256+n]?255:i*20,Rs[s+3]=i*255}};Nh(["great","orchard"]);In.setMap(kn,Rs);var Cn=In.env,Uh=window.T={r:In,m:kn,paint:(t)=>{Nh(t),In.heatTex.needsUpdate=!0},day(){Cn.sunC.setRGB(0.78,0.66,0.5),Cn.sky.setRGB(0.3,0.38,0.55),Cn.gnd.setRGB(0.2,0.19,0.27),Cn.fog.setRGB(0.5,0.6,0.75),Cn.fogK=0.35},night(){Cn.sunC.setRGB(0.16,0.22,0.4),Cn.sky.setRGB(0.1,0.14,0.27),Cn.gnd.setRGB(0.06,0.07,0.14),Cn.fog.setRGB(0.05,0.08,0.16),Cn.fogK=0.6},go(t,e){In.focus={x:t,y:kn.height(t,e),z:e}}};Uh.day();Uh.go(128,141);In.lights=[];for(let t of kn.hearths)if(t.lit)In.lights.push({x:t.x,y:kn.height(t.x,t.z)+1.6,z:t.z,r:14,c:[2.2,1.1,0.4]});for(let t of kn.props)if(t.t==="lamppost")In.lights.push({x:t.x+0.4,y:kn.height(t.x,t.z)+1.9,z:t.z,r:6,c:[1.3,0.75,0.3]});addEventListener("resize",()=>In.resize());var O0=performance.now(),Fh=()=>{In.render((performance.now()-O0)/1000),requestAnimationFrame(Fh)};Fh();
