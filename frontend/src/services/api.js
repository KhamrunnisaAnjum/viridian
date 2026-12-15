import axios from "axios";
const baseURL=(import.meta.env?.VITE_API_BASE_URL||"/api/v1/").replace(/\/*$/,"/");
export const api=axios.create({baseURL,timeout:20000,allowAbsoluteUrls:false,headers:{Accept:"application/json"}});
const key="viridian.jwt.v1";
function restore(){try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}}
let pair=restore(),flight,epoch=0;
export const signedIn=()=>Boolean(pair?.refresh);
export function storePair(value){
 if(value&&(!value.access||!value.refresh))throw Error("Missing credentials");
 if(!value)epoch++;pair=value;
 try{if(value)sessionStorage.setItem(key,JSON.stringify(value));else sessionStorage.removeItem(key)}catch{/* Memory only */}
}
function expire(){
 storePair(null);
 if(typeof window!=="undefined")window.dispatchEvent(new Event("viridian-expired"));
}
export function refresh(){
 if(flight)return flight;
 const old=pair;
 if(!old)return Promise.reject(Error("Signed out"));
 flight=api.post("accounts/token/refresh/",{refresh:old.refresh},{anonymous:true}).then(({data})=>{
 if(pair!==old)throw Error("Session changed");
 storePair(data);return data;
 }).catch(e=>{if(pair===old&&[400,401,403].includes(e.response?.status))expire();throw e}).finally(()=>{flight=null});
 return flight;
}
api.interceptors.request.use(c=>{
 if(!c.anonymous){
 if(!pair)throw Error("Sign in required");
 if(c.epoch!=null&&c.epoch!==epoch)throw Error("Session changed");c.epoch=epoch;c.headers.Authorization="Bearer "+pair.access;
 if(c.url==="accounts/logout/")c.data={refresh:pair.refresh};
 }
 return c;
});
api.interceptors.response.use(r=>r,async error=>{
 const c=error.config;
 if(!c||c.epoch!==epoch||c.anonymous||error.response?.status!==401||!pair||c.signal?.aborted)throw error;
 if(c.retried){if(c.headers.Authorization==="Bearer "+pair.access)expire();throw error}
 c.retried=true;
 if(c.headers.Authorization==="Bearer "+pair.access)await refresh();
 return api.request(c);
});
export function fieldsOf(error){
 const data=error.response?.data;
 if(!data||typeof data!=="object")return {};
 return Object.fromEntries(Object.entries(data).map(([k,v])=>[({name:"fullName",category_id:"category",latitude:"lat",longitude:"lng"})[k]||k,Array.isArray(v)?v.join(" "):typeof v==="string"?v:"Check this field."]));
}
