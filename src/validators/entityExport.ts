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
const namePattern1 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[A-Za-z][A-Za-z0-9_-]*$";

"use strict";
export const entityExport = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","export","entities","links","build"],"properties":{"format":{"const":4},"export":{"type":"object","additionalProperties":false,"properties":{"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"uniqueItems":true}},"required":["ruleset","extensions"]},"entities":{"type":"array","minItems":1,"items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"kind":{"$ref":"#/$defs/name"},"fields":{"type":"object"},"built":{"type":"object","additionalProperties":false,"properties":{"step":{"type":"integer","minimum":0},"id":{"type":"string"}},"required":["step","id"]}},"required":["id","kind","fields"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}},"build":{"type":"object","additionalProperties":false,"properties":{"steps":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"scenario":{"type":"object"},"characters":{"type":"object","propertyNames":{"pattern":namePattern1},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"entities":{"type":"array","minItems":1,"items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"kind":{"$ref":"#/$defs/name"},"fields":{"type":"object"},"built":{"type":"object","additionalProperties":false,"properties":{"step":{"type":"integer","minimum":0},"id":{"type":"string"}},"required":["step","id"]}},"required":["id","kind","fields"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}}},"required":["entities","links"]}},"log":{"type":"array","items":{"type":"object"}}},"required":["scenario","log"]}}},"required":["steps"]}}};
const pattern0 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern1 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern3 = new RegExp(namePattern1, "u");
const schema7 = {"type":"string","pattern":namePattern0};
const pattern2 = new RegExp(namePattern0, "u");

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
validate22.errors = vErrors;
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
if(data.export === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "export"}, "must have required property '"+"export"+"'");
errors++;
}
if(data.entities === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "entities"}, "must have required property '"+"entities"+"'");
errors++;
}
if(data.links === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "links"}, "must have required property '"+"links"+"'");
errors++;
}
if(data.build === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "build"}, "must have required property '"+"build"+"'");
errors++;
}
for(const key0 in data){
if(!(((((key0 === "format") || (key0 === "export")) || (key0 === "entities")) || (key0 === "links")) || (key0 === "build"))){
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
if(data.export !== undefined){
let data1 = data.export;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.ruleset === undefined){
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/required", "required", {missingProperty: "ruleset"}, "must have required property '"+"ruleset"+"'");
errors++;
}
if(data1.extensions === undefined){
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/required", "required", {missingProperty: "extensions"}, "must have required property '"+"extensions"+"'");
errors++;
}
for(const key1 in data1){
if(!((key1 === "ruleset") || (key1 === "extensions"))){
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.ruleset !== undefined){
let data2 = data1.ruleset;
if(data2 && typeof data2 == "object" && !Array.isArray(data2)){
if(data2.id === undefined){
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data2.version === undefined){
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key2 in data2){
if(!((key2 === "id") || (key2 === "version"))){
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
errors++;
}
}
if(data2.id !== undefined){
if(typeof data2.id !== "string"){
vErrors = fail(vErrors, instancePath+"/export/ruleset/id", "#/properties/export/properties/ruleset/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data2.version !== undefined){
let data4 = data2.version;
if(typeof data4 === "string"){
if(!pattern0.test(data4)){
vErrors = fail(vErrors, instancePath+"/export/ruleset/version", "#/properties/export/properties/ruleset/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/ruleset/version", "#/properties/export/properties/ruleset/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data1.extensions !== undefined){
let data5 = data1.extensions;
if(Array.isArray(data5)){
const len0 = data5.length;
for(let i0=0; i0<len0; i0++){
let data6 = data5[i0];
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
vErrors = fail(vErrors, instancePath+"/export/extensions/" + i0, "#/properties/export/properties/extensions/items/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/extensions/" + i0, "#/properties/export/properties/extensions/items/type", "type", {type: "string"}, "must be string");
errors++;
}
}
let i1 = data5.length;
let j0;
if(i1 > 1){
const indices0 = {};
for(;i1--;){
let item0 = data5[i1];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
vErrors = fail(vErrors, instancePath+"/export/extensions", "#/properties/export/properties/extensions/uniqueItems", "uniqueItems", {i: i1, j: j0}, "must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)");
errors++;
break;
}
indices0[item0] = i1;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/extensions", "#/properties/export/properties/extensions/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.entities !== undefined){
let data7 = data.entities;
if(Array.isArray(data7)){
if(data7.length < 1){
vErrors = fail(vErrors, instancePath+"/entities", "#/properties/entities/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len1 = data7.length;
for(let i2=0; i2<len1; i2++){
let data8 = data7[i2];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(data8.id === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data8.kind === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data8.fields === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/required", "required", {missingProperty: "fields"}, "must have required property '"+"fields"+"'");
errors++;
}
for(const key3 in data8){
if(!((((key3 === "id") || (key3 === "kind")) || (key3 === "fields")) || (key3 === "built"))){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/additionalProperties", "additionalProperties", {additionalProperty: key3}, "must NOT have additional properties");
errors++;
}
}
if(data8.id !== undefined){
if(typeof data8.id !== "string"){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/id", "#/properties/entities/items/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data8.kind !== undefined){
if(!(validate22(data8.kind, {instancePath:instancePath+"/entities/" + i2+"/kind",parentData:data8,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data8.fields !== undefined){
let data11 = data8.fields;
if(!(data11 && typeof data11 == "object" && !Array.isArray(data11))){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/fields", "#/properties/entities/items/properties/fields/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data8.built !== undefined){
let data12 = data8.built;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.step === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built", "#/properties/entities/items/properties/built/required", "required", {missingProperty: "step"}, "must have required property '"+"step"+"'");
errors++;
}
if(data12.id === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built", "#/properties/entities/items/properties/built/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
for(const key4 in data12){
if(!((key4 === "step") || (key4 === "id"))){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built", "#/properties/entities/items/properties/built/additionalProperties", "additionalProperties", {additionalProperty: key4}, "must NOT have additional properties");
errors++;
}
}
if(data12.step !== undefined){
let data13 = data12.step;
if(!((typeof data13 == "number") && (!(data13 % 1) && !isNaN(data13)))){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built/step", "#/properties/entities/items/properties/built/properties/step/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data13 == "number"){
if(data13 < 0 || isNaN(data13)){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built/step", "#/properties/entities/items/properties/built/properties/step/minimum", "minimum", {comparison: ">=", limit: 0}, "must be >= 0");
errors++;
}
}
}
if(data12.id !== undefined){
if(typeof data12.id !== "string"){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built/id", "#/properties/entities/items/properties/built/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/built", "#/properties/entities/items/properties/built/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities", "#/properties/entities/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.links !== undefined){
let data15 = data.links;
if(Array.isArray(data15)){
const len2 = data15.length;
for(let i3=0; i3<len2; i3++){
let data16 = data15[i3];
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
if(data16.rel === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data16.from === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data16.to === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key5 in data16){
if(!(((key5 === "rel") || (key5 === "from")) || (key5 === "to"))){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/additionalProperties", "additionalProperties", {additionalProperty: key5}, "must NOT have additional properties");
errors++;
}
}
if(data16.rel !== undefined){
if(!(validate22(data16.rel, {instancePath:instancePath+"/links/" + i3+"/rel",parentData:data16,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data16.from !== undefined){
if(typeof data16.from !== "string"){
vErrors = fail(vErrors, instancePath+"/links/" + i3+"/from", "#/properties/links/items/properties/from/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data16.to !== undefined){
if(typeof data16.to !== "string"){
vErrors = fail(vErrors, instancePath+"/links/" + i3+"/to", "#/properties/links/items/properties/to/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/links", "#/properties/links/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.build !== undefined){
let data20 = data.build;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.steps === undefined){
vErrors = fail(vErrors, instancePath+"/build", "#/properties/build/required", "required", {missingProperty: "steps"}, "must have required property '"+"steps"+"'");
errors++;
}
for(const key6 in data20){
if(!(key6 === "steps")){
vErrors = fail(vErrors, instancePath+"/build", "#/properties/build/additionalProperties", "additionalProperties", {additionalProperty: key6}, "must NOT have additional properties");
errors++;
}
}
if(data20.steps !== undefined){
let data21 = data20.steps;
if(Array.isArray(data21)){
const len3 = data21.length;
for(let i4=0; i4<len3; i4++){
let data22 = data21[i4];
if(data22 && typeof data22 == "object" && !Array.isArray(data22)){
if(data22.scenario === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/required", "required", {missingProperty: "scenario"}, "must have required property '"+"scenario"+"'");
errors++;
}
if(data22.log === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/required", "required", {missingProperty: "log"}, "must have required property '"+"log"+"'");
errors++;
}
for(const key7 in data22){
if(!(((key7 === "scenario") || (key7 === "characters")) || (key7 === "log"))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/additionalProperties", "additionalProperties", {additionalProperty: key7}, "must NOT have additional properties");
errors++;
}
}
if(data22.scenario !== undefined){
let data23 = data22.scenario;
if(!(data23 && typeof data23 == "object" && !Array.isArray(data23))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/scenario", "#/properties/build/properties/steps/items/properties/scenario/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data22.characters !== undefined){
let data24 = data22.characters;
if(data24 && typeof data24 == "object" && !Array.isArray(data24)){
for(const key8 in data24){
const _errs56 = errors;
if(typeof key8 === "string"){
if(!pattern3.test(key8)){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters", "#/properties/build/properties/steps/items/properties/characters/propertyNames/pattern", "pattern", {pattern: namePattern1}, "must match pattern \""+namePattern1+"\"", key8);
errors++;
}
}
var valid17 = _errs56 === errors;
if(!valid17){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters", "#/properties/build/properties/steps/items/properties/characters/propertyNames", "propertyNames", {propertyName: key8}, "property name must be valid");
errors++;
}
}
for(const key9 in data24){
let data25 = data24[key9];
if(data25 && typeof data25 == "object" && !Array.isArray(data25)){
if(data25.entities === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/build/properties/steps/items/properties/characters/additionalProperties/required", "required", {missingProperty: "entities"}, "must have required property '"+"entities"+"'");
errors++;
}
if(data25.links === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/build/properties/steps/items/properties/characters/additionalProperties/required", "required", {missingProperty: "links"}, "must have required property '"+"links"+"'");
errors++;
}
for(const key10 in data25){
if(!((key10 === "entities") || (key10 === "links"))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/build/properties/steps/items/properties/characters/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key10}, "must NOT have additional properties");
errors++;
}
}
if(data25.entities !== undefined){
let data26 = data25.entities;
if(Array.isArray(data26)){
if(data26.length < 1){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len4 = data26.length;
for(let i5=0; i5<len4; i5++){
let data27 = data26[i5];
if(data27 && typeof data27 == "object" && !Array.isArray(data27)){
if(data27.id === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data27.kind === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data27.fields === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/required", "required", {missingProperty: "fields"}, "must have required property '"+"fields"+"'");
errors++;
}
for(const key11 in data27){
if(!((((key11 === "id") || (key11 === "kind")) || (key11 === "fields")) || (key11 === "built"))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/additionalProperties", "additionalProperties", {additionalProperty: key11}, "must NOT have additional properties");
errors++;
}
}
if(data27.id !== undefined){
if(typeof data27.id !== "string"){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/id", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data27.kind !== undefined){
if(!(validate22(data27.kind, {instancePath:instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/kind",parentData:data27,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data27.fields !== undefined){
let data30 = data27.fields;
if(!(data30 && typeof data30 == "object" && !Array.isArray(data30))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/fields", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/fields/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data27.built !== undefined){
let data31 = data27.built;
if(data31 && typeof data31 == "object" && !Array.isArray(data31)){
if(data31.step === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/required", "required", {missingProperty: "step"}, "must have required property '"+"step"+"'");
errors++;
}
if(data31.id === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
for(const key12 in data31){
if(!((key12 === "step") || (key12 === "id"))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/additionalProperties", "additionalProperties", {additionalProperty: key12}, "must NOT have additional properties");
errors++;
}
}
if(data31.step !== undefined){
let data32 = data31.step;
if(!((typeof data32 == "number") && (!(data32 % 1) && !isNaN(data32)))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built/step", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/properties/step/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data32 == "number"){
if(data32 < 0 || isNaN(data32)){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built/step", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/properties/step/minimum", "minimum", {comparison: ">=", limit: 0}, "must be >= 0");
errors++;
}
}
}
if(data31.id !== undefined){
if(typeof data31.id !== "string"){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built/id", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5+"/built", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/properties/built/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities/" + i5, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/entities", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/entities/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data25.links !== undefined){
let data34 = data25.links;
if(Array.isArray(data34)){
const len5 = data34.length;
for(let i6=0; i6<len5; i6++){
let data35 = data34[i6];
if(data35 && typeof data35 == "object" && !Array.isArray(data35)){
if(data35.rel === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data35.from === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data35.to === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key13 in data35){
if(!(((key13 === "rel") || (key13 === "from")) || (key13 === "to"))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/additionalProperties", "additionalProperties", {additionalProperty: key13}, "must NOT have additional properties");
errors++;
}
}
if(data35.rel !== undefined){
if(!(validate22(data35.rel, {instancePath:instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6+"/rel",parentData:data35,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data35.from !== undefined){
if(typeof data35.from !== "string"){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6+"/from", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/properties/from/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data35.to !== undefined){
if(typeof data35.to !== "string"){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6+"/to", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/properties/to/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i6, "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/links", "#/properties/build/properties/steps/items/properties/characters/additionalProperties/properties/links/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/build/properties/steps/items/properties/characters/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/characters", "#/properties/build/properties/steps/items/properties/characters/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data22.log !== undefined){
let data39 = data22.log;
if(Array.isArray(data39)){
const len6 = data39.length;
for(let i7=0; i7<len6; i7++){
let data40 = data39[i7];
if(!(data40 && typeof data40 == "object" && !Array.isArray(data40))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/log/" + i7, "#/properties/build/properties/steps/items/properties/log/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/log", "#/properties/build/properties/steps/items/properties/log/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps", "#/properties/build/properties/steps/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build", "#/properties/build/type", "type", {type: "object"}, "must be object");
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
