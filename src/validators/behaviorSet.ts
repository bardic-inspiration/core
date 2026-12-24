// @ts-nocheck
// Generated from src/schemas.ts by scripts/validators.ts — do not edit by hand.
// Run `npm run validators` to regenerate after changing a schema.

function fail(errors, instancePath, schemaPath, keyword, params, message, propertyName) {
  const error = { instancePath, schemaPath, keyword, params, message };
  if (propertyName !== undefined) error.propertyName = propertyName;
  if (errors === null) return [error];
  errors.push(error);
  return errors;
}

const namePattern0 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*$";

"use strict";
export const behaviorSet = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}},"counts":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"number","minimum":0}},"countsByName":{"type":"object","additionalProperties":{"$ref":"#/$defs/counts"}}},"type":"object","additionalProperties":false,"required":["format","behaviorSet","ruleset","behaviors"],"properties":{"format":{"const":4},"behaviorSet":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string"},"uniqueItems":true},"helpers":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"$ref":"#/$defs/typeMap"},"type":{"type":"string"},"value":{"$ref":"#/$defs/expr"}},"required":["type","value"]}},"considerations":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"$ref":"#/$defs/typeMap"},"input":{"$ref":"#/$defs/expr"},"curve":{"type":"object","required":["kind"],"properties":{"kind":{"enum":["linear","polynomial","logistic","step"]}},"allOf":[{"if":{"properties":{"kind":{"const":"linear"}},"required":["kind"]},"then":{"type":"object","additionalProperties":false,"properties":{"kind":{},"slope":{"type":"number"},"offset":{"type":"number"}},"required":["kind","slope","offset"]}},{"if":{"properties":{"kind":{"const":"polynomial"}},"required":["kind"]},"then":{"type":"object","additionalProperties":false,"properties":{"kind":{},"exponent":{"type":"number","minimum":0},"slope":{"type":"number"},"offset":{"type":"number"},"invert":{"type":"boolean"}},"required":["kind","exponent"]}},{"if":{"properties":{"kind":{"const":"logistic"}},"required":["kind"]},"then":{"type":"object","additionalProperties":false,"properties":{"kind":{},"k":{"type":"number"},"mid":{"type":"number"}},"required":["kind","k","mid"]}},{"if":{"properties":{"kind":{"const":"step"}},"required":["kind"]},"then":{"type":"object","additionalProperties":false,"properties":{"kind":{},"threshold":{"type":"number"},"low":{"type":"number"},"high":{"type":"number"}},"required":["kind","threshold"]}}]}},"required":["input","curve"]}},"precedents":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"actor":{"$ref":"#/$defs/expr"},"intent":{"$ref":"#/$defs/expr"},"age":{"$ref":"#/$defs/expr"}},"required":["each","in","actor","intent"]},"actors":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"key":{"$ref":"#/$defs/expr"},"archetype":{"$ref":"#/$defs/expr"},"kind":{"$ref":"#/$defs/expr"}},"required":["each","in","key"]}},"behaviors":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"extends":{"$ref":"#/$defs/name"},"select":{"type":"object","required":["mode"],"properties":{"mode":{"enum":["best","weighted"]}},"allOf":[{"if":{"properties":{"mode":{"const":"best"}},"required":["mode"]},"then":{"type":"object","additionalProperties":false,"properties":{"mode":{}},"required":["mode"]}},{"if":{"properties":{"mode":{"const":"weighted"}},"required":["mode"]},"then":{"type":"object","additionalProperties":false,"properties":{"mode":{},"top":{"type":"integer","minimum":1},"temperature":{"type":"number","exclusiveMinimum":0}},"required":["mode"]}}]},"intents":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean","object"],"additionalProperties":false,"properties":{"combine":{"enum":["sum","product"]},"terms":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"use":{"$ref":"#/$defs/name"},"weight":{"$ref":"#/$defs/expr"}},"required":["use","weight"]},"minItems":1}},"required":[]}},"scores":{"$ref":"#/$defs/exprMap"},"chooseParam":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/exprMap"}},"memory":{"type":"object","additionalProperties":false,"properties":{"length":{"$ref":"#/$defs/expr"},"decay":{"type":["string","number","boolean","object"],"additionalProperties":false,"properties":{"kind":{"enum":["none","linear","exponential"]},"halfLife":{"type":["string","number","boolean"]}},"required":["kind"]}},"required":[]},"priors":{"type":"object","additionalProperties":false,"properties":{"default":{"$ref":"#/$defs/counts"},"byArchetype":{"$ref":"#/$defs/countsByName"},"byKind":{"$ref":"#/$defs/countsByName"},"precedentWeight":{"type":"number","minimum":0},"archetypeShare":{"type":"number","minimum":0,"maximum":1}},"required":[]},"goals":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"name":{"type":"string"},"when":{"$ref":"#/$defs/expr"},"scale":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"number"}}},"required":["name","when","scale"]}}},"required":[]}}}};
const func2 = Object.prototype.hasOwnProperty;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern2 = new RegExp(namePattern0, "u");
const schema7 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
vErrors = fail(vErrors, instancePath, "#/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key0);
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
vErrors = fail(vErrors, instancePath, "#/propertyNames", "propertyNames", {propertyName: key0}, "property name must be valid");
errors++;
}
}
for(const key1 in data){
if(typeof data[key1] !== "string"){
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate22.errors = vErrors;
return errors === 0;
}

const schema8 = {"type":["string","number","boolean"]};

function validate24(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(((typeof data !== "string") && (!(typeof data == "number"))) && (typeof data !== "boolean")){
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: schema8.type}, "must be string,number,boolean");
errors++;
}
validate24.errors = vErrors;
return errors === 0;
}

const schema9 = {"type":"string","pattern":namePattern0};

function validate28(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern2.test(data)){
vErrors = fail(vErrors, instancePath, "#/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "string"}, "must be string");
errors++;
}
validate28.errors = vErrors;
return errors === 0;
}

const schema10 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}};

function validate42(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
vErrors = fail(vErrors, instancePath, "#/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key0);
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
vErrors = fail(vErrors, instancePath, "#/propertyNames", "propertyNames", {propertyName: key0}, "property name must be valid");
errors++;
}
}
for(const key1 in data){
let data0 = data[key1];
if(((typeof data0 !== "string") && (!(typeof data0 == "number"))) && (typeof data0 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/type", "type", {type: schema10.additionalProperties.type}, "must be string,number,boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate42.errors = vErrors;
return errors === 0;
}

const schema11 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"number","minimum":0}};

function validate46(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
vErrors = fail(vErrors, instancePath, "#/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key0);
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
vErrors = fail(vErrors, instancePath, "#/propertyNames", "propertyNames", {propertyName: key0}, "property name must be valid");
errors++;
}
}
for(const key1 in data){
let data0 = data[key1];
if(typeof data0 == "number"){
if(data0 < 0 || isNaN(data0)){
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/minimum", "minimum", {comparison: ">=", limit: 0}, "must be >= 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate46.errors = vErrors;
return errors === 0;
}

const schema12 = {"type":"object","additionalProperties":{"$ref":"#/$defs/counts"}};

function validate48(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
if(!(validate46(data[key0], {instancePath:instancePath+"/" + key0.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data,parentDataProperty:key0,rootData}))){
vErrors = vErrors === null ? validate46.errors : vErrors.concat(validate46.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate48.errors = vErrors;
return errors === 0;
}


function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "format"}, "must have required property '"+"format"+"'");
errors++;
}
if(data.behaviorSet === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "behaviorSet"}, "must have required property '"+"behaviorSet"+"'");
errors++;
}
if(data.ruleset === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "ruleset"}, "must have required property '"+"ruleset"+"'");
errors++;
}
if(data.behaviors === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "behaviors"}, "must have required property '"+"behaviors"+"'");
errors++;
}
for(const key0 in data){
if(!(func2.call(schema6.properties, key0))){
vErrors = fail(vErrors, instancePath, "#/additionalProperties", "additionalProperties", {additionalProperty: key0}, "must NOT have additional properties");
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
vErrors = fail(vErrors, instancePath+"/format", "#/properties/format/const", "const", {allowedValue: 4}, "must be equal to constant");
errors++;
}
}
if(data.behaviorSet !== undefined){
let data1 = data.behaviorSet;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
vErrors = fail(vErrors, instancePath+"/behaviorSet", "#/properties/behaviorSet/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
vErrors = fail(vErrors, instancePath+"/behaviorSet", "#/properties/behaviorSet/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
vErrors = fail(vErrors, instancePath+"/behaviorSet/id", "#/properties/behaviorSet/properties/id/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviorSet/id", "#/properties/behaviorSet/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
vErrors = fail(vErrors, instancePath+"/behaviorSet/title", "#/properties/behaviorSet/properties/title/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviorSet", "#/properties/behaviorSet/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data4.version === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
vErrors = fail(vErrors, instancePath+"/ruleset/id", "#/properties/ruleset/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
vErrors = fail(vErrors, instancePath+"/ruleset/version", "#/properties/ruleset/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset/version", "#/properties/ruleset/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.extensions !== undefined){
let data7 = data.extensions;
if(Array.isArray(data7)){
const len0 = data7.length;
for(let i0=0; i0<len0; i0++){
if(typeof data7[i0] !== "string"){
vErrors = fail(vErrors, instancePath+"/extensions/" + i0, "#/properties/extensions/items/type", "type", {type: "string"}, "must be string");
errors++;
}
}
let i1 = data7.length;
let j0;
if(i1 > 1){
const indices0 = {};
for(;i1--;){
let item0 = data7[i1];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
vErrors = fail(vErrors, instancePath+"/extensions", "#/properties/extensions/uniqueItems", "uniqueItems", {i: i1, j: j0}, "must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)");
errors++;
break;
}
indices0[item0] = i1;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/extensions", "#/properties/extensions/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.helpers !== undefined){
let data9 = data.helpers;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
for(const key3 in data9){
const _errs23 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
vErrors = fail(vErrors, instancePath+"/helpers", "#/properties/helpers/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key3);
errors++;
}
}
var valid6 = _errs23 === errors;
if(!valid6){
vErrors = fail(vErrors, instancePath+"/helpers", "#/properties/helpers/propertyNames", "propertyNames", {propertyName: key3}, "property name must be valid");
errors++;
}
}
for(const key4 in data9){
let data10 = data9[key4];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
if(data10.type === undefined){
vErrors = fail(vErrors, instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/helpers/additionalProperties/required", "required", {missingProperty: "type"}, "must have required property '"+"type"+"'");
errors++;
}
if(data10.value === undefined){
vErrors = fail(vErrors, instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/helpers/additionalProperties/required", "required", {missingProperty: "value"}, "must have required property '"+"value"+"'");
errors++;
}
for(const key5 in data10){
if(!((((key5 === "doc") || (key5 === "params")) || (key5 === "type")) || (key5 === "value"))){
vErrors = fail(vErrors, instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/helpers/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key5}, "must NOT have additional properties");
errors++;
}
}
if(data10.doc !== undefined){
if(typeof data10.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/helpers/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data10.params !== undefined){
if(!(validate22(data10.params, {instancePath:instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data10,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data10.type !== undefined){
if(typeof data10.type !== "string"){
vErrors = fail(vErrors, instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/type", "#/properties/helpers/additionalProperties/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data10.value !== undefined){
if(!(validate24(data10.value, {instancePath:instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/value",parentData:data10,parentDataProperty:"value",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/helpers/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/helpers/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/helpers", "#/properties/helpers/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.considerations !== undefined){
let data15 = data.considerations;
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
for(const key6 in data15){
const _errs36 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
vErrors = fail(vErrors, instancePath+"/considerations", "#/properties/considerations/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key6);
errors++;
}
}
var valid9 = _errs36 === errors;
if(!valid9){
vErrors = fail(vErrors, instancePath+"/considerations", "#/properties/considerations/propertyNames", "propertyNames", {propertyName: key6}, "property name must be valid");
errors++;
}
}
for(const key7 in data15){
let data16 = data15[key7];
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
if(data16.input === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/considerations/additionalProperties/required", "required", {missingProperty: "input"}, "must have required property '"+"input"+"'");
errors++;
}
if(data16.curve === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/considerations/additionalProperties/required", "required", {missingProperty: "curve"}, "must have required property '"+"curve"+"'");
errors++;
}
for(const key8 in data16){
if(!((((key8 === "doc") || (key8 === "params")) || (key8 === "input")) || (key8 === "curve"))){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/considerations/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key8}, "must NOT have additional properties");
errors++;
}
}
if(data16.doc !== undefined){
if(typeof data16.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/considerations/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data16.params !== undefined){
if(!(validate22(data16.params, {instancePath:instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data16,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data16.input !== undefined){
if(!(validate24(data16.input, {instancePath:instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/input",parentData:data16,parentDataProperty:"input",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data16.curve !== undefined){
let data20 = data16.curve;
const _errs48 = errors;
let valid13 = true;
const _errs49 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
let missing0;
if((data20.kind === undefined) && (missing0 = "kind")){
const err37 = {};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
else {
if(data20.kind !== undefined){
if("linear" !== data20.kind){
const err38 = {};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
}
}
var _valid0 = _errs49 === errors;
errors = _errs48;
if(vErrors !== null){
if(_errs48){
vErrors.length = _errs48;
}
else {
vErrors = null;
}
}
if(_valid0){
const _errs51 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.kind === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data20.slope === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/required", "required", {missingProperty: "slope"}, "must have required property '"+"slope"+"'");
errors++;
}
if(data20.offset === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/required", "required", {missingProperty: "offset"}, "must have required property '"+"offset"+"'");
errors++;
}
for(const key9 in data20){
if(!(((key9 === "kind") || (key9 === "slope")) || (key9 === "offset"))){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/additionalProperties", "additionalProperties", {additionalProperty: key9}, "must NOT have additional properties");
errors++;
}
}
if(data20.slope !== undefined){
if(!(typeof data20.slope == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/slope", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/properties/slope/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.offset !== undefined){
if(!(typeof data20.offset == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/offset", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/properties/offset/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid0 = _errs51 === errors;
valid13 = _valid0;
}
if(!valid13){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/0/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
const _errs59 = errors;
let valid16 = true;
const _errs60 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
let missing1;
if((data20.kind === undefined) && (missing1 = "kind")){
const err47 = {};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
else {
if(data20.kind !== undefined){
if("polynomial" !== data20.kind){
const err48 = {};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
}
}
var _valid1 = _errs60 === errors;
errors = _errs59;
if(vErrors !== null){
if(_errs59){
vErrors.length = _errs59;
}
else {
vErrors = null;
}
}
if(_valid1){
const _errs62 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.kind === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data20.exponent === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/required", "required", {missingProperty: "exponent"}, "must have required property '"+"exponent"+"'");
errors++;
}
for(const key10 in data20){
if(!(((((key10 === "kind") || (key10 === "exponent")) || (key10 === "slope")) || (key10 === "offset")) || (key10 === "invert"))){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/additionalProperties", "additionalProperties", {additionalProperty: key10}, "must NOT have additional properties");
errors++;
}
}
if(data20.exponent !== undefined){
let data25 = data20.exponent;
if(typeof data25 == "number"){
if(data25 < 0 || isNaN(data25)){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/exponent", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/properties/exponent/minimum", "minimum", {comparison: ">=", limit: 0}, "must be >= 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/exponent", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/properties/exponent/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.slope !== undefined){
if(!(typeof data20.slope == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/slope", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/properties/slope/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.offset !== undefined){
if(!(typeof data20.offset == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/offset", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/properties/offset/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.invert !== undefined){
if(typeof data20.invert !== "boolean"){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/invert", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/properties/invert/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid1 = _errs62 === errors;
valid16 = _valid1;
}
if(!valid16){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/1/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
const _errs74 = errors;
let valid19 = true;
const _errs75 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
let missing2;
if((data20.kind === undefined) && (missing2 = "kind")){
const err59 = {};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
else {
if(data20.kind !== undefined){
if("logistic" !== data20.kind){
const err60 = {};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
}
}
var _valid2 = _errs75 === errors;
errors = _errs74;
if(vErrors !== null){
if(_errs74){
vErrors.length = _errs74;
}
else {
vErrors = null;
}
}
if(_valid2){
const _errs77 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.kind === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data20.k === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/required", "required", {missingProperty: "k"}, "must have required property '"+"k"+"'");
errors++;
}
if(data20.mid === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/required", "required", {missingProperty: "mid"}, "must have required property '"+"mid"+"'");
errors++;
}
for(const key11 in data20){
if(!(((key11 === "kind") || (key11 === "k")) || (key11 === "mid"))){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/additionalProperties", "additionalProperties", {additionalProperty: key11}, "must NOT have additional properties");
errors++;
}
}
if(data20.k !== undefined){
if(!(typeof data20.k == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/k", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/properties/k/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.mid !== undefined){
if(!(typeof data20.mid == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/mid", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/properties/mid/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid2 = _errs77 === errors;
valid19 = _valid2;
}
if(!valid19){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/2/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
const _errs85 = errors;
let valid22 = true;
const _errs86 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
let missing3;
if((data20.kind === undefined) && (missing3 = "kind")){
const err69 = {};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
else {
if(data20.kind !== undefined){
if("step" !== data20.kind){
const err70 = {};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
}
}
var _valid3 = _errs86 === errors;
errors = _errs85;
if(vErrors !== null){
if(_errs85){
vErrors.length = _errs85;
}
else {
vErrors = null;
}
}
if(_valid3){
const _errs88 = errors;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.kind === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data20.threshold === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/required", "required", {missingProperty: "threshold"}, "must have required property '"+"threshold"+"'");
errors++;
}
for(const key12 in data20){
if(!((((key12 === "kind") || (key12 === "threshold")) || (key12 === "low")) || (key12 === "high"))){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/additionalProperties", "additionalProperties", {additionalProperty: key12}, "must NOT have additional properties");
errors++;
}
}
if(data20.threshold !== undefined){
if(!(typeof data20.threshold == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/threshold", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/properties/threshold/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.low !== undefined){
if(!(typeof data20.low == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/low", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/properties/low/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data20.high !== undefined){
if(!(typeof data20.high == "number")){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/high", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/properties/high/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid3 = _errs88 === errors;
valid22 = _valid3;
}
if(!valid22){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/allOf/3/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.kind === undefined){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data20.kind !== undefined){
let data36 = data20.kind;
if(!((((data36 === "linear") || (data36 === "polynomial")) || (data36 === "logistic")) || (data36 === "step"))){
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve/kind", "#/properties/considerations/additionalProperties/properties/curve/properties/kind/enum", "enum", {allowedValues: schema6.properties.considerations.additionalProperties.properties.curve.properties.kind.enum}, "must be equal to one of the allowed values");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1")+"/curve", "#/properties/considerations/additionalProperties/properties/curve/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/considerations/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/considerations", "#/properties/considerations/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.precedents !== undefined){
let data37 = data.precedents;
if(data37 && typeof data37 == "object" && !Array.isArray(data37)){
if(data37.each === undefined){
vErrors = fail(vErrors, instancePath+"/precedents", "#/properties/precedents/required", "required", {missingProperty: "each"}, "must have required property '"+"each"+"'");
errors++;
}
if(data37.in === undefined){
vErrors = fail(vErrors, instancePath+"/precedents", "#/properties/precedents/required", "required", {missingProperty: "in"}, "must have required property '"+"in"+"'");
errors++;
}
if(data37.actor === undefined){
vErrors = fail(vErrors, instancePath+"/precedents", "#/properties/precedents/required", "required", {missingProperty: "actor"}, "must have required property '"+"actor"+"'");
errors++;
}
if(data37.intent === undefined){
vErrors = fail(vErrors, instancePath+"/precedents", "#/properties/precedents/required", "required", {missingProperty: "intent"}, "must have required property '"+"intent"+"'");
errors++;
}
for(const key13 in data37){
if(!(((((key13 === "each") || (key13 === "in")) || (key13 === "actor")) || (key13 === "intent")) || (key13 === "age"))){
vErrors = fail(vErrors, instancePath+"/precedents", "#/properties/precedents/additionalProperties", "additionalProperties", {additionalProperty: key13}, "must NOT have additional properties");
errors++;
}
}
if(data37.each !== undefined){
if(!(validate28(data37.each, {instancePath:instancePath+"/precedents/each",parentData:data37,parentDataProperty:"each",rootData}))){
vErrors = vErrors === null ? validate28.errors : vErrors.concat(validate28.errors);
errors = vErrors.length;
}
}
if(data37.in !== undefined){
if(!(validate24(data37.in, {instancePath:instancePath+"/precedents/in",parentData:data37,parentDataProperty:"in",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data37.actor !== undefined){
if(!(validate24(data37.actor, {instancePath:instancePath+"/precedents/actor",parentData:data37,parentDataProperty:"actor",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data37.intent !== undefined){
if(!(validate24(data37.intent, {instancePath:instancePath+"/precedents/intent",parentData:data37,parentDataProperty:"intent",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data37.age !== undefined){
if(!(validate24(data37.age, {instancePath:instancePath+"/precedents/age",parentData:data37,parentDataProperty:"age",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/precedents", "#/properties/precedents/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.actors !== undefined){
let data43 = data.actors;
if(Array.isArray(data43)){
const len1 = data43.length;
for(let i2=0; i2<len1; i2++){
let data44 = data43[i2];
if(data44 && typeof data44 == "object" && !Array.isArray(data44)){
if(data44.each === undefined){
vErrors = fail(vErrors, instancePath+"/actors/" + i2, "#/properties/actors/items/required", "required", {missingProperty: "each"}, "must have required property '"+"each"+"'");
errors++;
}
if(data44.in === undefined){
vErrors = fail(vErrors, instancePath+"/actors/" + i2, "#/properties/actors/items/required", "required", {missingProperty: "in"}, "must have required property '"+"in"+"'");
errors++;
}
if(data44.key === undefined){
vErrors = fail(vErrors, instancePath+"/actors/" + i2, "#/properties/actors/items/required", "required", {missingProperty: "key"}, "must have required property '"+"key"+"'");
errors++;
}
for(const key14 in data44){
if(!(((((key14 === "each") || (key14 === "in")) || (key14 === "key")) || (key14 === "archetype")) || (key14 === "kind"))){
vErrors = fail(vErrors, instancePath+"/actors/" + i2, "#/properties/actors/items/additionalProperties", "additionalProperties", {additionalProperty: key14}, "must NOT have additional properties");
errors++;
}
}
if(data44.each !== undefined){
if(!(validate28(data44.each, {instancePath:instancePath+"/actors/" + i2+"/each",parentData:data44,parentDataProperty:"each",rootData}))){
vErrors = vErrors === null ? validate28.errors : vErrors.concat(validate28.errors);
errors = vErrors.length;
}
}
if(data44.in !== undefined){
if(!(validate24(data44.in, {instancePath:instancePath+"/actors/" + i2+"/in",parentData:data44,parentDataProperty:"in",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data44.key !== undefined){
if(!(validate24(data44.key, {instancePath:instancePath+"/actors/" + i2+"/key",parentData:data44,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data44.archetype !== undefined){
if(!(validate24(data44.archetype, {instancePath:instancePath+"/actors/" + i2+"/archetype",parentData:data44,parentDataProperty:"archetype",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data44.kind !== undefined){
if(!(validate24(data44.kind, {instancePath:instancePath+"/actors/" + i2+"/kind",parentData:data44,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/actors/" + i2, "#/properties/actors/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/actors", "#/properties/actors/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.behaviors !== undefined){
let data50 = data.behaviors;
if(data50 && typeof data50 == "object" && !Array.isArray(data50)){
for(const key15 in data50){
const _errs118 = errors;
if(typeof key15 === "string"){
if(!pattern2.test(key15)){
vErrors = fail(vErrors, instancePath+"/behaviors", "#/properties/behaviors/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key15);
errors++;
}
}
var valid30 = _errs118 === errors;
if(!valid30){
vErrors = fail(vErrors, instancePath+"/behaviors", "#/properties/behaviors/propertyNames", "propertyNames", {propertyName: key15}, "property name must be valid");
errors++;
}
}
for(const key16 in data50){
let data51 = data50[key16];
if(data51 && typeof data51 == "object" && !Array.isArray(data51)){
for(const key17 in data51){
if(!(func2.call(schema6.properties.behaviors.additionalProperties.properties, key17))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/behaviors/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key17}, "must NOT have additional properties");
errors++;
}
}
if(data51.doc !== undefined){
if(typeof data51.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/behaviors/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data51.extends !== undefined){
if(!(validate28(data51.extends, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/extends",parentData:data51,parentDataProperty:"extends",rootData}))){
vErrors = vErrors === null ? validate28.errors : vErrors.concat(validate28.errors);
errors = vErrors.length;
}
}
if(data51.select !== undefined){
let data54 = data51.select;
const _errs129 = errors;
let valid34 = true;
const _errs130 = errors;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
let missing4;
if((data54.mode === undefined) && (missing4 = "mode")){
const err100 = {};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
else {
if(data54.mode !== undefined){
if("best" !== data54.mode){
const err101 = {};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
}
}
var _valid4 = _errs130 === errors;
errors = _errs129;
if(vErrors !== null){
if(_errs129){
vErrors.length = _errs129;
}
else {
vErrors = null;
}
}
if(_valid4){
const _errs132 = errors;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
if(data54.mode === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/0/then/required", "required", {missingProperty: "mode"}, "must have required property '"+"mode"+"'");
errors++;
}
for(const key18 in data54){
if(!(key18 === "mode")){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/0/then/additionalProperties", "additionalProperties", {additionalProperty: key18}, "must NOT have additional properties");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/0/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid4 = _errs132 === errors;
valid34 = _valid4;
}
if(!valid34){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/0/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
const _errs136 = errors;
let valid36 = true;
const _errs137 = errors;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
let missing5;
if((data54.mode === undefined) && (missing5 = "mode")){
const err106 = {};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
else {
if(data54.mode !== undefined){
if("weighted" !== data54.mode){
const err107 = {};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
}
}
var _valid5 = _errs137 === errors;
errors = _errs136;
if(vErrors !== null){
if(_errs136){
vErrors.length = _errs136;
}
else {
vErrors = null;
}
}
if(_valid5){
const _errs139 = errors;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
if(data54.mode === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/required", "required", {missingProperty: "mode"}, "must have required property '"+"mode"+"'");
errors++;
}
for(const key19 in data54){
if(!(((key19 === "mode") || (key19 === "top")) || (key19 === "temperature"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/additionalProperties", "additionalProperties", {additionalProperty: key19}, "must NOT have additional properties");
errors++;
}
}
if(data54.top !== undefined){
let data57 = data54.top;
if(!((typeof data57 == "number") && (!(data57 % 1) && !isNaN(data57)))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select/top", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/properties/top/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data57 == "number"){
if(data57 < 1 || isNaN(data57)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select/top", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/properties/top/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data54.temperature !== undefined){
let data58 = data54.temperature;
if(typeof data58 == "number"){
if(data58 <= 0 || isNaN(data58)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select/temperature", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/properties/temperature/exclusiveMinimum", "exclusiveMinimum", {comparison: ">", limit: 0}, "must be > 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select/temperature", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/properties/temperature/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid5 = _errs139 === errors;
valid36 = _valid5;
}
if(!valid36){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/allOf/1/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
if(data54.mode === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/required", "required", {missingProperty: "mode"}, "must have required property '"+"mode"+"'");
errors++;
}
if(data54.mode !== undefined){
let data59 = data54.mode;
if(!((data59 === "best") || (data59 === "weighted"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select/mode", "#/properties/behaviors/additionalProperties/properties/select/properties/mode/enum", "enum", {allowedValues: schema6.properties.behaviors.additionalProperties.properties.select.properties.mode.enum}, "must be equal to one of the allowed values");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/select", "#/properties/behaviors/additionalProperties/properties/select/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data51.intents !== undefined){
let data60 = data51.intents;
if(data60 && typeof data60 == "object" && !Array.isArray(data60)){
for(const key20 in data60){
const _errs149 = errors;
if(typeof key20 === "string"){
if(!pattern2.test(key20)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents", "#/properties/behaviors/additionalProperties/properties/intents/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key20);
errors++;
}
}
var valid40 = _errs149 === errors;
if(!valid40){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents", "#/properties/behaviors/additionalProperties/properties/intents/propertyNames", "propertyNames", {propertyName: key20}, "property name must be valid");
errors++;
}
}
for(const key21 in data60){
let data61 = data60[key21];
if((((typeof data61 !== "string") && (!(typeof data61 == "number"))) && (typeof data61 !== "boolean")) && (!(data61 && typeof data61 == "object" && !Array.isArray(data61)))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/type", "type", {type: schema6.properties.behaviors.additionalProperties.properties.intents.additionalProperties.type}, "must be string,number,boolean,object");
errors++;
}
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
for(const key22 in data61){
if(!((key22 === "combine") || (key22 === "terms"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key22}, "must NOT have additional properties");
errors++;
}
}
if(data61.combine !== undefined){
let data62 = data61.combine;
if(!((data62 === "sum") || (data62 === "product"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/combine", "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/combine/enum", "enum", {allowedValues: schema6.properties.behaviors.additionalProperties.properties.intents.additionalProperties.properties.combine.enum}, "must be equal to one of the allowed values");
errors++;
}
}
if(data61.terms !== undefined){
let data63 = data61.terms;
if(Array.isArray(data63)){
if(data63.length < 1){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms", "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/terms/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len2 = data63.length;
for(let i3=0; i3<len2; i3++){
let data64 = data63[i3];
if(data64 && typeof data64 == "object" && !Array.isArray(data64)){
if(data64.use === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms/" + i3, "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/terms/items/required", "required", {missingProperty: "use"}, "must have required property '"+"use"+"'");
errors++;
}
if(data64.weight === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms/" + i3, "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/terms/items/required", "required", {missingProperty: "weight"}, "must have required property '"+"weight"+"'");
errors++;
}
for(const key23 in data64){
if(!((key23 === "use") || (key23 === "weight"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms/" + i3, "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/terms/items/additionalProperties", "additionalProperties", {additionalProperty: key23}, "must NOT have additional properties");
errors++;
}
}
if(data64.use !== undefined){
if(!(validate28(data64.use, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms/" + i3+"/use",parentData:data64,parentDataProperty:"use",rootData}))){
vErrors = vErrors === null ? validate28.errors : vErrors.concat(validate28.errors);
errors = vErrors.length;
}
}
if(data64.weight !== undefined){
if(!(validate24(data64.weight, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms/" + i3+"/weight",parentData:data64,parentDataProperty:"weight",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms/" + i3, "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/terms/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents/" + key21.replace(/~/g, "~0").replace(/\//g, "~1")+"/terms", "#/properties/behaviors/additionalProperties/properties/intents/additionalProperties/properties/terms/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/intents", "#/properties/behaviors/additionalProperties/properties/intents/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data51.scores !== undefined){
if(!(validate42(data51.scores, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",parentData:data51,parentDataProperty:"scores",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
if(data51.chooseParam !== undefined){
let data68 = data51.chooseParam;
if(data68 && typeof data68 == "object" && !Array.isArray(data68)){
for(const key24 in data68){
const _errs165 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam", "#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key24);
errors++;
}
}
var valid46 = _errs165 === errors;
if(!valid46){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam", "#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames", "propertyNames", {propertyName: key24}, "property name must be valid");
errors++;
}
}
for(const key25 in data68){
if(!(validate42(data68[key25], {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data68,parentDataProperty:key25,rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam", "#/properties/behaviors/additionalProperties/properties/chooseParam/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data51.memory !== undefined){
let data70 = data51.memory;
if(data70 && typeof data70 == "object" && !Array.isArray(data70)){
for(const key26 in data70){
if(!((key26 === "length") || (key26 === "decay"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory", "#/properties/behaviors/additionalProperties/properties/memory/additionalProperties", "additionalProperties", {additionalProperty: key26}, "must NOT have additional properties");
errors++;
}
}
if(data70.length !== undefined){
if(!(validate24(data70.length, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory/length",parentData:data70,parentDataProperty:"length",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data70.decay !== undefined){
let data72 = data70.decay;
if((((typeof data72 !== "string") && (!(typeof data72 == "number"))) && (typeof data72 !== "boolean")) && (!(data72 && typeof data72 == "object" && !Array.isArray(data72)))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory/decay", "#/properties/behaviors/additionalProperties/properties/memory/properties/decay/type", "type", {type: schema6.properties.behaviors.additionalProperties.properties.memory.properties.decay.type}, "must be string,number,boolean,object");
errors++;
}
if(data72 && typeof data72 == "object" && !Array.isArray(data72)){
if(data72.kind === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory/decay", "#/properties/behaviors/additionalProperties/properties/memory/properties/decay/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
for(const key27 in data72){
if(!((key27 === "kind") || (key27 === "halfLife"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory/decay", "#/properties/behaviors/additionalProperties/properties/memory/properties/decay/additionalProperties", "additionalProperties", {additionalProperty: key27}, "must NOT have additional properties");
errors++;
}
}
if(data72.kind !== undefined){
let data73 = data72.kind;
if(!(((data73 === "none") || (data73 === "linear")) || (data73 === "exponential"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory/decay/kind", "#/properties/behaviors/additionalProperties/properties/memory/properties/decay/properties/kind/enum", "enum", {allowedValues: schema6.properties.behaviors.additionalProperties.properties.memory.properties.decay.properties.kind.enum}, "must be equal to one of the allowed values");
errors++;
}
}
if(data72.halfLife !== undefined){
let data74 = data72.halfLife;
if(((typeof data74 !== "string") && (!(typeof data74 == "number"))) && (typeof data74 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory/decay/halfLife", "#/properties/behaviors/additionalProperties/properties/memory/properties/decay/properties/halfLife/type", "type", {type: schema6.properties.behaviors.additionalProperties.properties.memory.properties.decay.properties.halfLife.type}, "must be string,number,boolean");
errors++;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/memory", "#/properties/behaviors/additionalProperties/properties/memory/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data51.priors !== undefined){
let data75 = data51.priors;
if(data75 && typeof data75 == "object" && !Array.isArray(data75)){
for(const key28 in data75){
if(!(((((key28 === "default") || (key28 === "byArchetype")) || (key28 === "byKind")) || (key28 === "precedentWeight")) || (key28 === "archetypeShare"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors", "#/properties/behaviors/additionalProperties/properties/priors/additionalProperties", "additionalProperties", {additionalProperty: key28}, "must NOT have additional properties");
errors++;
}
}
if(data75.default !== undefined){
if(!(validate46(data75.default, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/default",parentData:data75,parentDataProperty:"default",rootData}))){
vErrors = vErrors === null ? validate46.errors : vErrors.concat(validate46.errors);
errors = vErrors.length;
}
}
if(data75.byArchetype !== undefined){
if(!(validate48(data75.byArchetype, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/byArchetype",parentData:data75,parentDataProperty:"byArchetype",rootData}))){
vErrors = vErrors === null ? validate48.errors : vErrors.concat(validate48.errors);
errors = vErrors.length;
}
}
if(data75.byKind !== undefined){
if(!(validate48(data75.byKind, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/byKind",parentData:data75,parentDataProperty:"byKind",rootData}))){
vErrors = vErrors === null ? validate48.errors : vErrors.concat(validate48.errors);
errors = vErrors.length;
}
}
if(data75.precedentWeight !== undefined){
let data79 = data75.precedentWeight;
if(typeof data79 == "number"){
if(data79 < 0 || isNaN(data79)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/precedentWeight", "#/properties/behaviors/additionalProperties/properties/priors/properties/precedentWeight/minimum", "minimum", {comparison: ">=", limit: 0}, "must be >= 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/precedentWeight", "#/properties/behaviors/additionalProperties/properties/priors/properties/precedentWeight/type", "type", {type: "number"}, "must be number");
errors++;
}
}
if(data75.archetypeShare !== undefined){
let data80 = data75.archetypeShare;
if(typeof data80 == "number"){
if(data80 > 1 || isNaN(data80)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/archetypeShare", "#/properties/behaviors/additionalProperties/properties/priors/properties/archetypeShare/maximum", "maximum", {comparison: "<=", limit: 1}, "must be <= 1");
errors++;
}
if(data80 < 0 || isNaN(data80)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/archetypeShare", "#/properties/behaviors/additionalProperties/properties/priors/properties/archetypeShare/minimum", "minimum", {comparison: ">=", limit: 0}, "must be >= 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors/archetypeShare", "#/properties/behaviors/additionalProperties/properties/priors/properties/archetypeShare/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/priors", "#/properties/behaviors/additionalProperties/properties/priors/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data51.goals !== undefined){
let data81 = data51.goals;
if(Array.isArray(data81)){
const len3 = data81.length;
for(let i4=0; i4<len3; i4++){
let data82 = data81[i4];
if(data82 && typeof data82 == "object" && !Array.isArray(data82)){
if(data82.name === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4, "#/properties/behaviors/additionalProperties/properties/goals/items/required", "required", {missingProperty: "name"}, "must have required property '"+"name"+"'");
errors++;
}
if(data82.when === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4, "#/properties/behaviors/additionalProperties/properties/goals/items/required", "required", {missingProperty: "when"}, "must have required property '"+"when"+"'");
errors++;
}
if(data82.scale === undefined){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4, "#/properties/behaviors/additionalProperties/properties/goals/items/required", "required", {missingProperty: "scale"}, "must have required property '"+"scale"+"'");
errors++;
}
for(const key29 in data82){
if(!(((key29 === "name") || (key29 === "when")) || (key29 === "scale"))){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4, "#/properties/behaviors/additionalProperties/properties/goals/items/additionalProperties", "additionalProperties", {additionalProperty: key29}, "must NOT have additional properties");
errors++;
}
}
if(data82.name !== undefined){
if(typeof data82.name !== "string"){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4+"/name", "#/properties/behaviors/additionalProperties/properties/goals/items/properties/name/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data82.when !== undefined){
if(!(validate24(data82.when, {instancePath:instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4+"/when",parentData:data82,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
}
if(data82.scale !== undefined){
let data85 = data82.scale;
if(data85 && typeof data85 == "object" && !Array.isArray(data85)){
for(const key30 in data85){
const _errs198 = errors;
if(typeof key30 === "string"){
if(!pattern2.test(key30)){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4+"/scale", "#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key30);
errors++;
}
}
var valid54 = _errs198 === errors;
if(!valid54){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4+"/scale", "#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames", "propertyNames", {propertyName: key30}, "property name must be valid");
errors++;
}
}
for(const key31 in data85){
if(!(typeof data85[key31] == "number")){
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4+"/scale/" + key31.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/additionalProperties/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4+"/scale", "#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i4, "#/properties/behaviors/additionalProperties/properties/goals/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals", "#/properties/behaviors/additionalProperties/properties/goals/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors/" + key16.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/behaviors/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/behaviors", "#/properties/behaviors/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate21.errors = vErrors;
return errors === 0;
}
