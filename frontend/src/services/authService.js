import {api,storePair,signedIn,refresh,fieldsOf} from "./api.js";
export class AuthError extends Error {}
export function normalize(user){
 const role={CITIZEN:"citizen",ADMIN:"admin",OFFICER:"officer"}[user?.role];
 if(!user?.id||typeof role!=="string")throw new AuthError("Your account role is unavailable.");
 return {...user,role};
}
export const registration=({fullName,email,password})=>({name:fullName.trim(),email:email.trim(),password});
async function call(path,data,signal,anonymous=true){
 try{return (await api.request({url:"accounts/"+path+"/",method:data?"post":"get",data,signal,anonymous})).data}
 catch(e){
 const fields=fieldsOf(e);
 const err=new AuthError(!e.response||e.response.status>=500?"The account service is unreachable. Please try again.":e.response.status===401?"Check your email and password and try again.":fields.detail||"Check the highlighted fields and try again.");
 err.fields=fields;throw err;
 }
}
export const authService={
 forgot:(email,signal)=>call("forgot-password",{email},signal),
 reset:(token,new_password,signal)=>call("reset-password",{token,new_password},signal),
 confirmEmail:(token,signal)=>call("verify-email",{token},signal),
 get canRestore(){return signedIn()},
 async login({email,password},signal){
 const {user,access,refresh}=await call("login",{email,password},signal);
 const account=normalize(user);if(!signal?.aborted)storePair({access,refresh});return account;
 },
 register:(values,signal)=>call("register",registration(values),signal),
 currentUser:async signal=>normalize(await call("me",null,signal,false)),
 verify:(token,signal)=>call("token/verify",{token},signal),
 refresh,
 async logout(){try{await call("logout",{},undefined,false)}finally{storePair(null)}},
};
