const definitions = new Map();
const cache = new Map();
const helpers = {
  extends: Object.assign,
  assertThisInitialized(value) { if (value === undefined) throw new ReferenceError(); return value; },
  inheritsLoose(child, parent) { child.prototype = Object.create(parent.prototype, {constructor:{value:child,writable:true,configurable:true}}); Object.setPrototypeOf(child,parent); },
  wrapNativeSuper(parent) { function Wrapped(...args) { return Reflect.construct(parent,args,this.constructor); } helpers.inheritsLoose(Wrapped,parent); return Wrapped; },
  createClass(ctor, proto=[], statics=[]) { for(const [target,fields] of [[ctor.prototype,proto],[ctor,statics]]) for (const {key,...descriptor} of fields || []) Object.defineProperty(target,key,{configurable:true,...('value' in descriptor ? {writable:true}:{}),...descriptor}); return ctor; },
  createForOfIteratorHelperLoose(value) {const iterator=value[Symbol.iterator]();return iterator.next.bind(iterator);},
  objectWithoutPropertiesLoose(value,excluded) {return Object.fromEntries(Object.entries(value).filter(([name])=>!excluded.includes(name))); }
};
cache.set('rollupPluginModLoBabelHelpers.js',helpers);
cache.set('cc',{cclegacy:{_RF:{push(){},pop(){}}}});
export const System={register(name,deps,declare){definitions.set(name.split('/').pop(),{deps,declare});}};
export function load(name) {
  if(cache.has(name)) return cache.get(name);
  const definition=definitions.get(name);
  if(!definition) throw new Error('Missing rule module: '+name);
  const result={}; cache.set(name,result);
  const factory=definition.declare((key,value)=>{if(typeof key==='string')result[key]=value;else Object.assign(result,key);return value;});
  definition.deps.forEach((dep,index)=>{if(factory.setters[index])factory.setters[index](load(dep.replace(/^\.\//,'')));});
  factory.execute();
  return result;
}
