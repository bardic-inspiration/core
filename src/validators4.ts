// @ts-nocheck
// Generated from src/schemas.ts by scripts/validators.ts — do not edit by hand.
// Run `npm run validators` to regenerate after changing a schema.

function ucs2length(str) {
  const len = str.length;
  let length = 0;
  let pos = 0;
  let value;
  while (pos < len) {
    length++;
    value = str.charCodeAt(pos++);
    if (value >= 0xd800 && value <= 0xdbff && pos < len) {
      value = str.charCodeAt(pos);
      if ((value & 0xfc00) === 0xdc00) pos++;
    }
  }
  return length;
}

"use strict";
export const ruleset = validate10;
const schema11 = {"$defs":{"effect":{"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"n":{"type":["string","number","boolean"]},"d":{"type":["string","number","boolean"]}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"type":["string","number","boolean"]}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"type":["string","number","boolean"]},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"type":["string","number","boolean"]}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"type":["string","number","boolean"]},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"in":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"offer":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}},"default":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"subject":{"type":["string","number","boolean"]}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]}},"type":"object","additionalProperties":false,"required":["format","ruleset"],"properties":{"format":{"const":4},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"open":{"type":"array","items":{"type":"string"}},"uses":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"pattern":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object"}},"required":["pattern"]}},"seats":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1,"uniqueItems":true},"enums":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[A-Za-z0-9_./-]+$"},"minItems":1,"uniqueItems":true}},"tables":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{}},"space":{"type":"object","additionalProperties":false,"properties":{"grid":{"enum":["square","none"]},"adjacency":{"enum":[4,8]},"corners":{"enum":["open","closed"]},"unit":{"type":"integer","minimum":1},"increment":{"type":"integer","minimum":1},"vertical":{"type":"boolean"},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"layers":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"mutable":{"type":"boolean"},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type","default"]}},"blocksMove":{"type":["string","number","boolean"]},"blocksSight":{"type":["string","number","boolean"]},"size":{"type":"object","additionalProperties":false,"properties":{"min":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3},"max":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3}},"required":[]},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"type":["string","number","boolean"]},"message":{"type":"string"}},"required":["that","message"]}},"places":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"uniqueItems":true},"map":{"type":"object","additionalProperties":false,"properties":{"standard":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"only":{"type":"boolean"}},"required":["standard"]},"levels":{"type":"integer","minimum":1}},"required":["grid"]},"globals":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"}},"required":["type"]}},"kinds":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"agent":{"type":"object","additionalProperties":false,"properties":{"seat":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"archetype":{"type":["string","number","boolean"]}},"required":["seat"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type"]}},"derived":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"value":{"type":["string","number","boolean"]},"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"doc":{"type":"string"}},"required":["type","value"]}},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"type":["string","number","boolean"]},"message":{"type":"string"}},"required":["that","message"]}},"public":{"type":"boolean"}},"required":[]}},"relations":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"from":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"to":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"inverse":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"doc":{"type":"string"}},"required":["from","to"]}},"signals":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"doc":{"type":"string"},"returns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"required":[]}},"reactions":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"on":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"when":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["on","do"]}},"procedures":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"returns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["do"]}},"intents":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"in":{"type":["string","number","boolean"]},"range":{"type":"object","additionalProperties":false,"properties":{"min":{"type":["string","number","boolean"]},"max":{"type":["string","number","boolean"]},"step":{"type":["string","number","boolean"]}},"required":["min","max"]},"contact":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}},"required":["type"]}]}},"gate":{"anyOf":[{"type":["string","number","boolean"]},{"type":"array","items":{"type":["string","number","boolean"]}}]},"effects":{"type":"array","items":{"$ref":"#/$defs/effect"}},"actor":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"returns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"required":["effects","actor"]}},"menus":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"uniqueItems":true}},"flow":{"type":"array","items":{"$ref":"#/$defs/effect"}},"reports":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"subject":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"recall":{"const":false}},"required":["fields"]}}}};
const func2 = Object.prototype.hasOwnProperty;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern2 = new RegExp("^[a-z][A-Za-z0-9_]*$", "u");
const pattern5 = new RegExp("^[A-Za-z0-9_./-]+$", "u");
const pattern23 = new RegExp("^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$", "u");
const schema12 = {"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"n":{"type":["string","number","boolean"]},"d":{"type":["string","number","boolean"]}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"type":["string","number","boolean"]}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"type":["string","number","boolean"]},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"type":["string","number","boolean"]}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"type":["string","number","boolean"]},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"in":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"offer":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}},"default":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"subject":{"type":["string","number","boolean"]}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]};
const wrapper0 = {validate: validate11};
const func4 = ucs2length;

function validate11(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
const _errs1 = errors;
let valid0 = false;
const _errs2 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.let === undefined){
const err0 = {instancePath,schemaPath:"#/anyOf/0/required",keyword:"required",params:{missingProperty: "let"},message:"must have required property '"+"let"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
}
var _valid0 = _errs2 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs3 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.roll === undefined){
const err1 = {instancePath,schemaPath:"#/anyOf/1/required",keyword:"required",params:{missingProperty: "roll"},message:"must have required property '"+"roll"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
}
var _valid0 = _errs3 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs4 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.set === undefined){
const err2 = {instancePath,schemaPath:"#/anyOf/2/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
var _valid0 = _errs4 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs5 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.at === undefined){
const err3 = {instancePath,schemaPath:"#/anyOf/3/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
var _valid0 = _errs5 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs6 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.create === undefined){
const err4 = {instancePath,schemaPath:"#/anyOf/4/required",keyword:"required",params:{missingProperty: "create"},message:"must have required property '"+"create"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
var _valid0 = _errs6 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs7 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.destroy === undefined){
const err5 = {instancePath,schemaPath:"#/anyOf/5/required",keyword:"required",params:{missingProperty: "destroy"},message:"must have required property '"+"destroy"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
var _valid0 = _errs7 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs8 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.link === undefined){
const err6 = {instancePath,schemaPath:"#/anyOf/6/required",keyword:"required",params:{missingProperty: "link"},message:"must have required property '"+"link"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
var _valid0 = _errs8 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs9 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.unlink === undefined){
const err7 = {instancePath,schemaPath:"#/anyOf/7/required",keyword:"required",params:{missingProperty: "unlink"},message:"must have required property '"+"unlink"+"'"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
var _valid0 = _errs9 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs10 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.if === undefined){
const err8 = {instancePath,schemaPath:"#/anyOf/8/required",keyword:"required",params:{missingProperty: "if"},message:"must have required property '"+"if"+"'"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
var _valid0 = _errs10 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs11 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.each === undefined){
const err9 = {instancePath,schemaPath:"#/anyOf/9/required",keyword:"required",params:{missingProperty: "each"},message:"must have required property '"+"each"+"'"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
var _valid0 = _errs11 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs12 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.while === undefined){
const err10 = {instancePath,schemaPath:"#/anyOf/10/required",keyword:"required",params:{missingProperty: "while"},message:"must have required property '"+"while"+"'"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
var _valid0 = _errs12 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs13 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.prompt === undefined){
const err11 = {instancePath,schemaPath:"#/anyOf/11/required",keyword:"required",params:{missingProperty: "prompt"},message:"must have required property '"+"prompt"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
var _valid0 = _errs13 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs14 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.done === undefined){
const err12 = {instancePath,schemaPath:"#/anyOf/12/required",keyword:"required",params:{missingProperty: "done"},message:"must have required property '"+"done"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
var _valid0 = _errs14 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs15 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.emit === undefined){
const err13 = {instancePath,schemaPath:"#/anyOf/13/required",keyword:"required",params:{missingProperty: "emit"},message:"must have required property '"+"emit"+"'"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
var _valid0 = _errs15 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs16 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.call === undefined){
const err14 = {instancePath,schemaPath:"#/anyOf/14/required",keyword:"required",params:{missingProperty: "call"},message:"must have required property '"+"call"+"'"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
var _valid0 = _errs16 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs17 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.observe === undefined){
const err15 = {instancePath,schemaPath:"#/anyOf/15/required",keyword:"required",params:{missingProperty: "observe"},message:"must have required property '"+"observe"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
var _valid0 = _errs17 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs18 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.withdraw === undefined){
const err16 = {instancePath,schemaPath:"#/anyOf/16/required",keyword:"required",params:{missingProperty: "withdraw"},message:"must have required property '"+"withdraw"+"'"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
var _valid0 = _errs18 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs19 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.forget === undefined){
const err17 = {instancePath,schemaPath:"#/anyOf/17/required",keyword:"required",params:{missingProperty: "forget"},message:"must have required property '"+"forget"+"'"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
var _valid0 = _errs19 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs20 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.replaceMemory === undefined){
const err18 = {instancePath,schemaPath:"#/anyOf/18/required",keyword:"required",params:{missingProperty: "replaceMemory"},message:"must have required property '"+"replaceMemory"+"'"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
var _valid0 = _errs20 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs21 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.fabricate === undefined){
const err19 = {instancePath,schemaPath:"#/anyOf/19/required",keyword:"required",params:{missingProperty: "fabricate"},message:"must have required property '"+"fabricate"+"'"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
var _valid0 = _errs21 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs22 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.restoreMemory === undefined){
const err20 = {instancePath,schemaPath:"#/anyOf/20/required",keyword:"required",params:{missingProperty: "restoreMemory"},message:"must have required property '"+"restoreMemory"+"'"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
var _valid0 = _errs22 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs23 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.validate === undefined){
const err21 = {instancePath,schemaPath:"#/anyOf/21/required",keyword:"required",params:{missingProperty: "validate"},message:"must have required property '"+"validate"+"'"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
var _valid0 = _errs23 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs24 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.evaluateEnd === undefined){
const err22 = {instancePath,schemaPath:"#/anyOf/22/required",keyword:"required",params:{missingProperty: "evaluateEnd"},message:"must have required property '"+"evaluateEnd"+"'"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
var _valid0 = _errs24 === errors;
valid0 = valid0 || _valid0;
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
if(!valid0){
const err23 = {instancePath,schemaPath:"#/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
else {
errors = _errs1;
if(vErrors !== null){
if(_errs1){
vErrors.length = _errs1;
}
else {
vErrors = null;
}
}
}
const _errs26 = errors;
let valid2 = true;
const _errs27 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if((data.let === undefined) && (missing0 = "let")){
const err24 = {};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
var _valid1 = _errs27 === errors;
errors = _errs26;
if(vErrors !== null){
if(_errs26){
vErrors.length = _errs26;
}
else {
vErrors = null;
}
}
if(_valid1){
const _errs28 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.let === undefined){
const err25 = {instancePath,schemaPath:"#/allOf/0/then/required",keyword:"required",params:{missingProperty: "let"},message:"must have required property '"+"let"+"'"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
for(const key0 in data){
if(!(key0 === "let")){
const err26 = {instancePath,schemaPath:"#/allOf/0/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.let !== undefined){
let data0 = data.let;
if(data0 && typeof data0 == "object" && !Array.isArray(data0)){
for(const key1 in data0){
const _errs33 = errors;
if(typeof key1 === "string"){
if(!pattern2.test(key1)){
const err27 = {instancePath:instancePath+"/let",schemaPath:"#/allOf/0/then/properties/let/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key1};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
var valid4 = _errs33 === errors;
if(!valid4){
const err28 = {instancePath:instancePath+"/let",schemaPath:"#/allOf/0/then/properties/let/propertyNames",keyword:"propertyNames",params:{propertyName: key1},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
for(const key2 in data0){
let data1 = data0[key2];
if(((typeof data1 !== "string") && (!(typeof data1 == "number"))) && (typeof data1 !== "boolean")){
const err29 = {instancePath:instancePath+"/let/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/0/then/properties/let/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[0].then.properties.let.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
}
else {
const err30 = {instancePath:instancePath+"/let",schemaPath:"#/allOf/0/then/properties/let/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
}
else {
const err31 = {instancePath,schemaPath:"#/allOf/0/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
var _valid1 = _errs28 === errors;
valid2 = _valid1;
}
if(!valid2){
const err32 = {instancePath,schemaPath:"#/allOf/0/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
const _errs38 = errors;
let valid6 = true;
const _errs39 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing1;
if((data.roll === undefined) && (missing1 = "roll")){
const err33 = {};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
var _valid2 = _errs39 === errors;
errors = _errs38;
if(vErrors !== null){
if(_errs38){
vErrors.length = _errs38;
}
else {
vErrors = null;
}
}
if(_valid2){
const _errs40 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.roll === undefined){
const err34 = {instancePath,schemaPath:"#/allOf/1/then/required",keyword:"required",params:{missingProperty: "roll"},message:"must have required property '"+"roll"+"'"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
for(const key3 in data){
if(!(key3 === "roll")){
const err35 = {instancePath,schemaPath:"#/allOf/1/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
if(data.roll !== undefined){
let data2 = data.roll;
if(data2 && typeof data2 == "object" && !Array.isArray(data2)){
if(data2.as === undefined){
const err36 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/required",keyword:"required",params:{missingProperty: "as"},message:"must have required property '"+"as"+"'"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
if(data2.d === undefined){
const err37 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/required",keyword:"required",params:{missingProperty: "d"},message:"must have required property '"+"d"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
for(const key4 in data2){
if(!(((key4 === "as") || (key4 === "n")) || (key4 === "d"))){
const err38 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
if(data2.as !== undefined){
let data3 = data2.as;
if(typeof data3 === "string"){
if(!pattern2.test(data3)){
const err39 = {instancePath:instancePath+"/roll/as",schemaPath:"#/allOf/1/then/properties/roll/properties/as/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
else {
const err40 = {instancePath:instancePath+"/roll/as",schemaPath:"#/allOf/1/then/properties/roll/properties/as/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data2.n !== undefined){
let data4 = data2.n;
if(((typeof data4 !== "string") && (!(typeof data4 == "number"))) && (typeof data4 !== "boolean")){
const err41 = {instancePath:instancePath+"/roll/n",schemaPath:"#/allOf/1/then/properties/roll/properties/n/type",keyword:"type",params:{type: schema12.allOf[1].then.properties.roll.properties.n.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data2.d !== undefined){
let data5 = data2.d;
if(((typeof data5 !== "string") && (!(typeof data5 == "number"))) && (typeof data5 !== "boolean")){
const err42 = {instancePath:instancePath+"/roll/d",schemaPath:"#/allOf/1/then/properties/roll/properties/d/type",keyword:"type",params:{type: schema12.allOf[1].then.properties.roll.properties.d.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
}
else {
const err43 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
}
else {
const err44 = {instancePath,schemaPath:"#/allOf/1/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
var _valid2 = _errs40 === errors;
valid6 = _valid2;
}
if(!valid6){
const err45 = {instancePath,schemaPath:"#/allOf/1/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
const _errs53 = errors;
let valid9 = true;
const _errs54 = errors;
const _errs55 = errors;
const _errs56 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing2;
if((data.at === undefined) && (missing2 = "at")){
const err46 = {};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
var valid10 = _errs56 === errors;
if(valid10){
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
errors = _errs55;
if(vErrors !== null){
if(_errs55){
vErrors.length = _errs55;
}
else {
vErrors = null;
}
}
}
if(errors === _errs54){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing3;
if((data.set === undefined) && (missing3 = "set")){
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
var _valid3 = _errs54 === errors;
errors = _errs53;
if(vErrors !== null){
if(_errs53){
vErrors.length = _errs53;
}
else {
vErrors = null;
}
}
if(_valid3){
const _errs57 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.set === undefined){
const err49 = {instancePath,schemaPath:"#/allOf/2/then/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
for(const key5 in data){
if(!(key5 === "set")){
const err50 = {instancePath,schemaPath:"#/allOf/2/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data.set !== undefined){
let data6 = data.set;
if(data6 && typeof data6 == "object" && !Array.isArray(data6)){
if(Object.keys(data6).length < 1){
const err51 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/2/then/properties/set/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
for(const key6 in data6){
let data7 = data6[key6];
if(((typeof data7 !== "string") && (!(typeof data7 == "number"))) && (typeof data7 !== "boolean")){
const err52 = {instancePath:instancePath+"/set/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/2/then/properties/set/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[2].then.properties.set.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
}
else {
const err53 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/2/then/properties/set/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
}
else {
const err54 = {instancePath,schemaPath:"#/allOf/2/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
var _valid3 = _errs57 === errors;
valid9 = _valid3;
}
if(!valid9){
const err55 = {instancePath,schemaPath:"#/allOf/2/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
const _errs66 = errors;
let valid13 = true;
const _errs67 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing4;
if((data.at === undefined) && (missing4 = "at")){
const err56 = {};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
var _valid4 = _errs67 === errors;
errors = _errs66;
if(vErrors !== null){
if(_errs66){
vErrors.length = _errs66;
}
else {
vErrors = null;
}
}
if(_valid4){
const _errs68 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.at === undefined){
const err57 = {instancePath,schemaPath:"#/allOf/3/then/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
if(data.set === undefined){
const err58 = {instancePath,schemaPath:"#/allOf/3/then/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
for(const key7 in data){
if(!((key7 === "at") || (key7 === "set"))){
const err59 = {instancePath,schemaPath:"#/allOf/3/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data.at !== undefined){
let data8 = data.at;
if(((typeof data8 !== "string") && (!(typeof data8 == "number"))) && (typeof data8 !== "boolean")){
const err60 = {instancePath:instancePath+"/at",schemaPath:"#/allOf/3/then/properties/at/type",keyword:"type",params:{type: schema12.allOf[3].then.properties.at.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
if(data.set !== undefined){
let data9 = data.set;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
if(Object.keys(data9).length < 1){
const err61 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
for(const key8 in data9){
const _errs75 = errors;
if(typeof key8 === "string"){
if(!pattern2.test(key8)){
const err62 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key8};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
var valid15 = _errs75 === errors;
if(!valid15){
const err63 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/propertyNames",keyword:"propertyNames",params:{propertyName: key8},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
for(const key9 in data9){
let data10 = data9[key9];
if(((typeof data10 !== "string") && (!(typeof data10 == "number"))) && (typeof data10 !== "boolean")){
const err64 = {instancePath:instancePath+"/set/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/3/then/properties/set/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[3].then.properties.set.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
}
}
else {
const err65 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
}
else {
const err66 = {instancePath,schemaPath:"#/allOf/3/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
var _valid4 = _errs68 === errors;
valid13 = _valid4;
}
if(!valid13){
const err67 = {instancePath,schemaPath:"#/allOf/3/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
const _errs80 = errors;
let valid17 = true;
const _errs81 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing5;
if((data.create === undefined) && (missing5 = "create")){
const err68 = {};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
var _valid5 = _errs81 === errors;
errors = _errs80;
if(vErrors !== null){
if(_errs80){
vErrors.length = _errs80;
}
else {
vErrors = null;
}
}
if(_valid5){
const _errs82 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.create === undefined){
const err69 = {instancePath,schemaPath:"#/allOf/4/then/required",keyword:"required",params:{missingProperty: "create"},message:"must have required property '"+"create"+"'"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
for(const key10 in data){
if(!(key10 === "create")){
const err70 = {instancePath,schemaPath:"#/allOf/4/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
if(data.create !== undefined){
let data11 = data.create;
if(data11 && typeof data11 == "object" && !Array.isArray(data11)){
if(data11.kind === undefined){
const err71 = {instancePath:instancePath+"/create",schemaPath:"#/allOf/4/then/properties/create/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
for(const key11 in data11){
if(!(((key11 === "kind") || (key11 === "as")) || (key11 === "fields"))){
const err72 = {instancePath:instancePath+"/create",schemaPath:"#/allOf/4/then/properties/create/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data11.kind !== undefined){
let data12 = data11.kind;
if(typeof data12 === "string"){
if(!pattern2.test(data12)){
const err73 = {instancePath:instancePath+"/create/kind",schemaPath:"#/allOf/4/then/properties/create/properties/kind/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
else {
const err74 = {instancePath:instancePath+"/create/kind",schemaPath:"#/allOf/4/then/properties/create/properties/kind/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
if(data11.as !== undefined){
let data13 = data11.as;
if(typeof data13 === "string"){
if(!pattern2.test(data13)){
const err75 = {instancePath:instancePath+"/create/as",schemaPath:"#/allOf/4/then/properties/create/properties/as/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
else {
const err76 = {instancePath:instancePath+"/create/as",schemaPath:"#/allOf/4/then/properties/create/properties/as/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data11.fields !== undefined){
let data14 = data11.fields;
if(data14 && typeof data14 == "object" && !Array.isArray(data14)){
for(const key12 in data14){
const _errs94 = errors;
if(typeof key12 === "string"){
if(!pattern2.test(key12)){
const err77 = {instancePath:instancePath+"/create/fields",schemaPath:"#/allOf/4/then/properties/create/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key12};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
}
var valid20 = _errs94 === errors;
if(!valid20){
const err78 = {instancePath:instancePath+"/create/fields",schemaPath:"#/allOf/4/then/properties/create/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key12},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
for(const key13 in data14){
let data15 = data14[key13];
if(((typeof data15 !== "string") && (!(typeof data15 == "number"))) && (typeof data15 !== "boolean")){
const err79 = {instancePath:instancePath+"/create/fields/" + key13.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/4/then/properties/create/properties/fields/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[4].then.properties.create.properties.fields.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
}
else {
const err80 = {instancePath:instancePath+"/create/fields",schemaPath:"#/allOf/4/then/properties/create/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
}
else {
const err81 = {instancePath:instancePath+"/create",schemaPath:"#/allOf/4/then/properties/create/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
}
else {
const err82 = {instancePath,schemaPath:"#/allOf/4/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
var _valid5 = _errs82 === errors;
valid17 = _valid5;
}
if(!valid17){
const err83 = {instancePath,schemaPath:"#/allOf/4/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
const _errs99 = errors;
let valid22 = true;
const _errs100 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing6;
if((data.destroy === undefined) && (missing6 = "destroy")){
const err84 = {};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
var _valid6 = _errs100 === errors;
errors = _errs99;
if(vErrors !== null){
if(_errs99){
vErrors.length = _errs99;
}
else {
vErrors = null;
}
}
if(_valid6){
const _errs101 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.destroy === undefined){
const err85 = {instancePath,schemaPath:"#/allOf/5/then/required",keyword:"required",params:{missingProperty: "destroy"},message:"must have required property '"+"destroy"+"'"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
for(const key14 in data){
if(!(key14 === "destroy")){
const err86 = {instancePath,schemaPath:"#/allOf/5/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key14},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data.destroy !== undefined){
let data16 = data.destroy;
if(((typeof data16 !== "string") && (!(typeof data16 == "number"))) && (typeof data16 !== "boolean")){
const err87 = {instancePath:instancePath+"/destroy",schemaPath:"#/allOf/5/then/properties/destroy/type",keyword:"type",params:{type: schema12.allOf[5].then.properties.destroy.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
}
else {
const err88 = {instancePath,schemaPath:"#/allOf/5/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
var _valid6 = _errs101 === errors;
valid22 = _valid6;
}
if(!valid22){
const err89 = {instancePath,schemaPath:"#/allOf/5/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
const _errs107 = errors;
let valid24 = true;
const _errs108 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing7;
if((data.link === undefined) && (missing7 = "link")){
const err90 = {};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
var _valid7 = _errs108 === errors;
errors = _errs107;
if(vErrors !== null){
if(_errs107){
vErrors.length = _errs107;
}
else {
vErrors = null;
}
}
if(_valid7){
const _errs109 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.link === undefined){
const err91 = {instancePath,schemaPath:"#/allOf/6/then/required",keyword:"required",params:{missingProperty: "link"},message:"must have required property '"+"link"+"'"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
for(const key15 in data){
if(!(key15 === "link")){
const err92 = {instancePath,schemaPath:"#/allOf/6/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
if(data.link !== undefined){
let data17 = data.link;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.rel === undefined){
const err93 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
if(data17.from === undefined){
const err94 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
if(data17.to === undefined){
const err95 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
for(const key16 in data17){
if(!(((key16 === "rel") || (key16 === "from")) || (key16 === "to"))){
const err96 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key16},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
if(data17.rel !== undefined){
let data18 = data17.rel;
if(typeof data18 === "string"){
if(!pattern2.test(data18)){
const err97 = {instancePath:instancePath+"/link/rel",schemaPath:"#/allOf/6/then/properties/link/properties/rel/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
}
else {
const err98 = {instancePath:instancePath+"/link/rel",schemaPath:"#/allOf/6/then/properties/link/properties/rel/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
if(data17.from !== undefined){
let data19 = data17.from;
if(((typeof data19 !== "string") && (!(typeof data19 == "number"))) && (typeof data19 !== "boolean")){
const err99 = {instancePath:instancePath+"/link/from",schemaPath:"#/allOf/6/then/properties/link/properties/from/type",keyword:"type",params:{type: schema12.allOf[6].then.properties.link.properties.from.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
if(data17.to !== undefined){
let data20 = data17.to;
if(((typeof data20 !== "string") && (!(typeof data20 == "number"))) && (typeof data20 !== "boolean")){
const err100 = {instancePath:instancePath+"/link/to",schemaPath:"#/allOf/6/then/properties/link/properties/to/type",keyword:"type",params:{type: schema12.allOf[6].then.properties.link.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
}
else {
const err101 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err102 = {instancePath,schemaPath:"#/allOf/6/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
var _valid7 = _errs109 === errors;
valid24 = _valid7;
}
if(!valid24){
const err103 = {instancePath,schemaPath:"#/allOf/6/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
const _errs122 = errors;
let valid27 = true;
const _errs123 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing8;
if((data.unlink === undefined) && (missing8 = "unlink")){
const err104 = {};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
var _valid8 = _errs123 === errors;
errors = _errs122;
if(vErrors !== null){
if(_errs122){
vErrors.length = _errs122;
}
else {
vErrors = null;
}
}
if(_valid8){
const _errs124 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.unlink === undefined){
const err105 = {instancePath,schemaPath:"#/allOf/7/then/required",keyword:"required",params:{missingProperty: "unlink"},message:"must have required property '"+"unlink"+"'"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
for(const key17 in data){
if(!(key17 === "unlink")){
const err106 = {instancePath,schemaPath:"#/allOf/7/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key17},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
if(data.unlink !== undefined){
let data21 = data.unlink;
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
if(data21.rel === undefined){
const err107 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
if(data21.from === undefined){
const err108 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
if(data21.to === undefined){
const err109 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
for(const key18 in data21){
if(!(((key18 === "rel") || (key18 === "from")) || (key18 === "to"))){
const err110 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key18},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
if(data21.rel !== undefined){
let data22 = data21.rel;
if(typeof data22 === "string"){
if(!pattern2.test(data22)){
const err111 = {instancePath:instancePath+"/unlink/rel",schemaPath:"#/allOf/7/then/properties/unlink/properties/rel/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
else {
const err112 = {instancePath:instancePath+"/unlink/rel",schemaPath:"#/allOf/7/then/properties/unlink/properties/rel/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
if(data21.from !== undefined){
let data23 = data21.from;
if(((typeof data23 !== "string") && (!(typeof data23 == "number"))) && (typeof data23 !== "boolean")){
const err113 = {instancePath:instancePath+"/unlink/from",schemaPath:"#/allOf/7/then/properties/unlink/properties/from/type",keyword:"type",params:{type: schema12.allOf[7].then.properties.unlink.properties.from.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
if(data21.to !== undefined){
let data24 = data21.to;
if(((typeof data24 !== "string") && (!(typeof data24 == "number"))) && (typeof data24 !== "boolean")){
const err114 = {instancePath:instancePath+"/unlink/to",schemaPath:"#/allOf/7/then/properties/unlink/properties/to/type",keyword:"type",params:{type: schema12.allOf[7].then.properties.unlink.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
}
else {
const err115 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
}
}
else {
const err116 = {instancePath,schemaPath:"#/allOf/7/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
var _valid8 = _errs124 === errors;
valid27 = _valid8;
}
if(!valid27){
const err117 = {instancePath,schemaPath:"#/allOf/7/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
const _errs137 = errors;
let valid30 = true;
const _errs138 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing9;
if((data.if === undefined) && (missing9 = "if")){
const err118 = {};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
var _valid9 = _errs138 === errors;
errors = _errs137;
if(vErrors !== null){
if(_errs137){
vErrors.length = _errs137;
}
else {
vErrors = null;
}
}
if(_valid9){
const _errs139 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.if === undefined){
const err119 = {instancePath,schemaPath:"#/allOf/8/then/required",keyword:"required",params:{missingProperty: "if"},message:"must have required property '"+"if"+"'"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
if(data.then === undefined){
const err120 = {instancePath,schemaPath:"#/allOf/8/then/required",keyword:"required",params:{missingProperty: "then"},message:"must have required property '"+"then"+"'"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
for(const key19 in data){
if(!(((key19 === "if") || (key19 === "then")) || (key19 === "else"))){
const err121 = {instancePath,schemaPath:"#/allOf/8/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key19},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
if(data.if !== undefined){
let data25 = data.if;
if(((typeof data25 !== "string") && (!(typeof data25 == "number"))) && (typeof data25 !== "boolean")){
const err122 = {instancePath:instancePath+"/if",schemaPath:"#/allOf/8/then/properties/if/type",keyword:"type",params:{type: schema12.allOf[8].then.properties.if.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
if(data.then !== undefined){
let data26 = data.then;
if(Array.isArray(data26)){
const len0 = data26.length;
for(let i0=0; i0<len0; i0++){
if(!(wrapper0.validate(data26[i0], {instancePath:instancePath+"/then/" + i0,parentData:data26,parentDataProperty:i0,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err123 = {instancePath:instancePath+"/then",schemaPath:"#/allOf/8/then/properties/then/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
if(data.else !== undefined){
let data28 = data.else;
if(Array.isArray(data28)){
const len1 = data28.length;
for(let i1=0; i1<len1; i1++){
if(!(wrapper0.validate(data28[i1], {instancePath:instancePath+"/else/" + i1,parentData:data28,parentDataProperty:i1,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err124 = {instancePath:instancePath+"/else",schemaPath:"#/allOf/8/then/properties/else/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
}
else {
const err125 = {instancePath,schemaPath:"#/allOf/8/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
var _valid9 = _errs139 === errors;
valid30 = _valid9;
}
if(!valid30){
const err126 = {instancePath,schemaPath:"#/allOf/8/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
const _errs151 = errors;
let valid36 = true;
const _errs152 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing10;
if((data.each === undefined) && (missing10 = "each")){
const err127 = {};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
}
var _valid10 = _errs152 === errors;
errors = _errs151;
if(vErrors !== null){
if(_errs151){
vErrors.length = _errs151;
}
else {
vErrors = null;
}
}
if(_valid10){
const _errs153 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.each === undefined){
const err128 = {instancePath,schemaPath:"#/allOf/9/then/required",keyword:"required",params:{missingProperty: "each"},message:"must have required property '"+"each"+"'"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
if(data.in === undefined){
const err129 = {instancePath,schemaPath:"#/allOf/9/then/required",keyword:"required",params:{missingProperty: "in"},message:"must have required property '"+"in"+"'"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
if(data.do === undefined){
const err130 = {instancePath,schemaPath:"#/allOf/9/then/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
for(const key20 in data){
if(!(((key20 === "each") || (key20 === "in")) || (key20 === "do"))){
const err131 = {instancePath,schemaPath:"#/allOf/9/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key20},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
}
if(data.each !== undefined){
let data30 = data.each;
if(typeof data30 === "string"){
if(!pattern2.test(data30)){
const err132 = {instancePath:instancePath+"/each",schemaPath:"#/allOf/9/then/properties/each/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
}
else {
const err133 = {instancePath:instancePath+"/each",schemaPath:"#/allOf/9/then/properties/each/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
}
if(data.in !== undefined){
let data31 = data.in;
if(((typeof data31 !== "string") && (!(typeof data31 == "number"))) && (typeof data31 !== "boolean")){
const err134 = {instancePath:instancePath+"/in",schemaPath:"#/allOf/9/then/properties/in/type",keyword:"type",params:{type: schema12.allOf[9].then.properties.in.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
if(data.do !== undefined){
let data32 = data.do;
if(Array.isArray(data32)){
const len2 = data32.length;
for(let i2=0; i2<len2; i2++){
if(!(wrapper0.validate(data32[i2], {instancePath:instancePath+"/do/" + i2,parentData:data32,parentDataProperty:i2,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err135 = {instancePath:instancePath+"/do",schemaPath:"#/allOf/9/then/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
}
else {
const err136 = {instancePath,schemaPath:"#/allOf/9/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
var _valid10 = _errs153 === errors;
valid36 = _valid10;
}
if(!valid36){
const err137 = {instancePath,schemaPath:"#/allOf/9/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
const _errs164 = errors;
let valid40 = true;
const _errs165 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing11;
if((data.while === undefined) && (missing11 = "while")){
const err138 = {};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
var _valid11 = _errs165 === errors;
errors = _errs164;
if(vErrors !== null){
if(_errs164){
vErrors.length = _errs164;
}
else {
vErrors = null;
}
}
if(_valid11){
const _errs166 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.while === undefined){
const err139 = {instancePath,schemaPath:"#/allOf/10/then/required",keyword:"required",params:{missingProperty: "while"},message:"must have required property '"+"while"+"'"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
if(data.do === undefined){
const err140 = {instancePath,schemaPath:"#/allOf/10/then/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
for(const key21 in data){
if(!((key21 === "while") || (key21 === "do"))){
const err141 = {instancePath,schemaPath:"#/allOf/10/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key21},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
}
if(data.while !== undefined){
let data34 = data.while;
if(((typeof data34 !== "string") && (!(typeof data34 == "number"))) && (typeof data34 !== "boolean")){
const err142 = {instancePath:instancePath+"/while",schemaPath:"#/allOf/10/then/properties/while/type",keyword:"type",params:{type: schema12.allOf[10].then.properties.while.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
}
if(data.do !== undefined){
let data35 = data.do;
if(Array.isArray(data35)){
const len3 = data35.length;
for(let i3=0; i3<len3; i3++){
if(!(wrapper0.validate(data35[i3], {instancePath:instancePath+"/do/" + i3,parentData:data35,parentDataProperty:i3,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err143 = {instancePath:instancePath+"/do",schemaPath:"#/allOf/10/then/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
}
else {
const err144 = {instancePath,schemaPath:"#/allOf/10/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
var _valid11 = _errs166 === errors;
valid40 = _valid11;
}
if(!valid40){
const err145 = {instancePath,schemaPath:"#/allOf/10/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
const _errs175 = errors;
let valid44 = true;
const _errs176 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing12;
if((data.prompt === undefined) && (missing12 = "prompt")){
const err146 = {};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
}
var _valid12 = _errs176 === errors;
errors = _errs175;
if(vErrors !== null){
if(_errs175){
vErrors.length = _errs175;
}
else {
vErrors = null;
}
}
if(_valid12){
const _errs177 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.prompt === undefined){
const err147 = {instancePath,schemaPath:"#/allOf/11/then/required",keyword:"required",params:{missingProperty: "prompt"},message:"must have required property '"+"prompt"+"'"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
for(const key22 in data){
if(!(key22 === "prompt")){
const err148 = {instancePath,schemaPath:"#/allOf/11/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key22},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
if(data.prompt !== undefined){
let data37 = data.prompt;
if(data37 && typeof data37 == "object" && !Array.isArray(data37)){
if(data37.agent === undefined){
const err149 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/required",keyword:"required",params:{missingProperty: "agent"},message:"must have required property '"+"agent"+"'"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
if(data37.offer === undefined){
const err150 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/required",keyword:"required",params:{missingProperty: "offer"},message:"must have required property '"+"offer"+"'"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
for(const key23 in data37){
if(!(((((((key23 === "agent") || (key23 === "with")) || (key23 === "offer")) || (key23 === "repeat")) || (key23 === "ifNone")) || (key23 === "as")) || (key23 === "default"))){
const err151 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key23},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
}
if(data37.agent !== undefined){
let data38 = data37.agent;
if(((typeof data38 !== "string") && (!(typeof data38 == "number"))) && (typeof data38 !== "boolean")){
const err152 = {instancePath:instancePath+"/prompt/agent",schemaPath:"#/allOf/11/then/properties/prompt/properties/agent/type",keyword:"type",params:{type: schema12.allOf[11].then.properties.prompt.properties.agent.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
}
if(data37.with !== undefined){
let data39 = data37.with;
if(data39 && typeof data39 == "object" && !Array.isArray(data39)){
for(const key24 in data39){
const _errs187 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
const err153 = {instancePath:instancePath+"/prompt/with",schemaPath:"#/allOf/11/then/properties/prompt/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
}
}
var valid47 = _errs187 === errors;
if(!valid47){
const err154 = {instancePath:instancePath+"/prompt/with",schemaPath:"#/allOf/11/then/properties/prompt/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
}
for(const key25 in data39){
let data40 = data39[key25];
if(((typeof data40 !== "string") && (!(typeof data40 == "number"))) && (typeof data40 !== "boolean")){
const err155 = {instancePath:instancePath+"/prompt/with/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/11/then/properties/prompt/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[11].then.properties.prompt.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
}
}
else {
const err156 = {instancePath:instancePath+"/prompt/with",schemaPath:"#/allOf/11/then/properties/prompt/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
}
if(data37.offer !== undefined){
let data41 = data37.offer;
if(Array.isArray(data41)){
if(data41.length < 1){
const err157 = {instancePath:instancePath+"/prompt/offer",schemaPath:"#/allOf/11/then/properties/prompt/properties/offer/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
const len4 = data41.length;
for(let i4=0; i4<len4; i4++){
let data42 = data41[i4];
if(typeof data42 === "string"){
if(!pattern2.test(data42)){
const err158 = {instancePath:instancePath+"/prompt/offer/" + i4,schemaPath:"#/allOf/11/then/properties/prompt/properties/offer/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
}
else {
const err159 = {instancePath:instancePath+"/prompt/offer/" + i4,schemaPath:"#/allOf/11/then/properties/prompt/properties/offer/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
}
}
else {
const err160 = {instancePath:instancePath+"/prompt/offer",schemaPath:"#/allOf/11/then/properties/prompt/properties/offer/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
}
if(data37.repeat !== undefined){
if(typeof data37.repeat !== "boolean"){
const err161 = {instancePath:instancePath+"/prompt/repeat",schemaPath:"#/allOf/11/then/properties/prompt/properties/repeat/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
if(data37.ifNone !== undefined){
let data44 = data37.ifNone;
if(Array.isArray(data44)){
const len5 = data44.length;
for(let i5=0; i5<len5; i5++){
if(!(wrapper0.validate(data44[i5], {instancePath:instancePath+"/prompt/ifNone/" + i5,parentData:data44,parentDataProperty:i5,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err162 = {instancePath:instancePath+"/prompt/ifNone",schemaPath:"#/allOf/11/then/properties/prompt/properties/ifNone/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
}
if(data37.as !== undefined){
let data46 = data37.as;
if(data46 && typeof data46 == "object" && !Array.isArray(data46)){
for(const key26 in data46){
const _errs202 = errors;
if(typeof key26 === "string"){
if(!pattern2.test(key26)){
const err163 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key26};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
}
var valid53 = _errs202 === errors;
if(!valid53){
const err164 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key26},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
for(const key27 in data46){
let data47 = data46[key27];
if(typeof data47 === "string"){
if(!pattern2.test(data47)){
const err165 = {instancePath:instancePath+"/prompt/as/" + key27.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/11/then/properties/prompt/properties/as/additionalProperties/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
else {
const err166 = {instancePath:instancePath+"/prompt/as/" + key27.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/11/then/properties/prompt/properties/as/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
}
else {
const err167 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
}
if(data37.default !== undefined){
let data48 = data37.default;
if(data48 && typeof data48 == "object" && !Array.isArray(data48)){
for(const key28 in data48){
const _errs208 = errors;
if(typeof key28 === "string"){
if(!pattern2.test(key28)){
const err168 = {instancePath:instancePath+"/prompt/default",schemaPath:"#/allOf/11/then/properties/prompt/properties/default/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key28};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
}
var valid55 = _errs208 === errors;
if(!valid55){
const err169 = {instancePath:instancePath+"/prompt/default",schemaPath:"#/allOf/11/then/properties/prompt/properties/default/propertyNames",keyword:"propertyNames",params:{propertyName: key28},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
}
for(const key29 in data48){
let data49 = data48[key29];
if(((typeof data49 !== "string") && (!(typeof data49 == "number"))) && (typeof data49 !== "boolean")){
const err170 = {instancePath:instancePath+"/prompt/default/" + key29.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/11/then/properties/prompt/properties/default/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[11].then.properties.prompt.properties.default.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
}
else {
const err171 = {instancePath:instancePath+"/prompt/default",schemaPath:"#/allOf/11/then/properties/prompt/properties/default/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
}
}
else {
const err172 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
}
}
else {
const err173 = {instancePath,schemaPath:"#/allOf/11/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
var _valid12 = _errs177 === errors;
valid44 = _valid12;
}
if(!valid44){
const err174 = {instancePath,schemaPath:"#/allOf/11/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
const _errs213 = errors;
let valid57 = true;
const _errs214 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing13;
if((data.done === undefined) && (missing13 = "done")){
const err175 = {};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
var _valid13 = _errs214 === errors;
errors = _errs213;
if(vErrors !== null){
if(_errs213){
vErrors.length = _errs213;
}
else {
vErrors = null;
}
}
if(_valid13){
const _errs215 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.done === undefined){
const err176 = {instancePath,schemaPath:"#/allOf/12/then/required",keyword:"required",params:{missingProperty: "done"},message:"must have required property '"+"done"+"'"};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
for(const key30 in data){
if(!(key30 === "done")){
const err177 = {instancePath,schemaPath:"#/allOf/12/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key30},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
}
if(data.done !== undefined){
if(true !== data.done){
const err178 = {instancePath:instancePath+"/done",schemaPath:"#/allOf/12/then/properties/done/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
}
else {
const err179 = {instancePath,schemaPath:"#/allOf/12/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
var _valid13 = _errs215 === errors;
valid57 = _valid13;
}
if(!valid57){
const err180 = {instancePath,schemaPath:"#/allOf/12/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
const _errs220 = errors;
let valid59 = true;
const _errs221 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing14;
if((data.emit === undefined) && (missing14 = "emit")){
const err181 = {};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
}
var _valid14 = _errs221 === errors;
errors = _errs220;
if(vErrors !== null){
if(_errs220){
vErrors.length = _errs220;
}
else {
vErrors = null;
}
}
if(_valid14){
const _errs222 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.emit === undefined){
const err182 = {instancePath,schemaPath:"#/allOf/13/then/required",keyword:"required",params:{missingProperty: "emit"},message:"must have required property '"+"emit"+"'"};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
for(const key31 in data){
if(!(((key31 === "emit") || (key31 === "with")) || (key31 === "as"))){
const err183 = {instancePath,schemaPath:"#/allOf/13/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key31},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
}
if(data.emit !== undefined){
let data51 = data.emit;
if(typeof data51 === "string"){
if(!pattern23.test(data51)){
const err184 = {instancePath:instancePath+"/emit",schemaPath:"#/allOf/13/then/properties/emit/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\""};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
}
else {
const err185 = {instancePath:instancePath+"/emit",schemaPath:"#/allOf/13/then/properties/emit/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
}
if(data.with !== undefined){
let data52 = data.with;
if(data52 && typeof data52 == "object" && !Array.isArray(data52)){
for(const key32 in data52){
const _errs229 = errors;
if(typeof key32 === "string"){
if(!pattern2.test(key32)){
const err186 = {instancePath:instancePath+"/with",schemaPath:"#/allOf/13/then/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key32};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
}
var valid61 = _errs229 === errors;
if(!valid61){
const err187 = {instancePath:instancePath+"/with",schemaPath:"#/allOf/13/then/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key32},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
}
for(const key33 in data52){
let data53 = data52[key33];
if(((typeof data53 !== "string") && (!(typeof data53 == "number"))) && (typeof data53 !== "boolean")){
const err188 = {instancePath:instancePath+"/with/" + key33.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/13/then/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[13].then.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
}
}
else {
const err189 = {instancePath:instancePath+"/with",schemaPath:"#/allOf/13/then/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
}
if(data.as !== undefined){
let data54 = data.as;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
for(const key34 in data54){
const _errs235 = errors;
if(typeof key34 === "string"){
if(!pattern2.test(key34)){
const err190 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key34};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
}
var valid63 = _errs235 === errors;
if(!valid63){
const err191 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key34},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
}
for(const key35 in data54){
let data55 = data54[key35];
if(typeof data55 === "string"){
if(!pattern2.test(data55)){
const err192 = {instancePath:instancePath+"/as/" + key35.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/13/then/properties/as/additionalProperties/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
}
else {
const err193 = {instancePath:instancePath+"/as/" + key35.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/13/then/properties/as/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
}
else {
const err194 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
}
}
else {
const err195 = {instancePath,schemaPath:"#/allOf/13/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
var _valid14 = _errs222 === errors;
valid59 = _valid14;
}
if(!valid59){
const err196 = {instancePath,schemaPath:"#/allOf/13/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
const _errs240 = errors;
let valid65 = true;
const _errs241 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing15;
if((data.call === undefined) && (missing15 = "call")){
const err197 = {};
if(vErrors === null){
vErrors = [err197];
}
else {
vErrors.push(err197);
}
errors++;
}
}
var _valid15 = _errs241 === errors;
errors = _errs240;
if(vErrors !== null){
if(_errs240){
vErrors.length = _errs240;
}
else {
vErrors = null;
}
}
if(_valid15){
const _errs242 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.call === undefined){
const err198 = {instancePath,schemaPath:"#/allOf/14/then/required",keyword:"required",params:{missingProperty: "call"},message:"must have required property '"+"call"+"'"};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
for(const key36 in data){
if(!(((key36 === "call") || (key36 === "with")) || (key36 === "as"))){
const err199 = {instancePath,schemaPath:"#/allOf/14/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key36},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
}
if(data.call !== undefined){
let data56 = data.call;
if(typeof data56 === "string"){
if(!pattern2.test(data56)){
const err200 = {instancePath:instancePath+"/call",schemaPath:"#/allOf/14/then/properties/call/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
}
else {
const err201 = {instancePath:instancePath+"/call",schemaPath:"#/allOf/14/then/properties/call/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
}
}
if(data.with !== undefined){
let data57 = data.with;
if(data57 && typeof data57 == "object" && !Array.isArray(data57)){
for(const key37 in data57){
const _errs249 = errors;
if(typeof key37 === "string"){
if(!pattern2.test(key37)){
const err202 = {instancePath:instancePath+"/with",schemaPath:"#/allOf/14/then/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key37};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
}
var valid67 = _errs249 === errors;
if(!valid67){
const err203 = {instancePath:instancePath+"/with",schemaPath:"#/allOf/14/then/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key37},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
}
for(const key38 in data57){
let data58 = data57[key38];
if(((typeof data58 !== "string") && (!(typeof data58 == "number"))) && (typeof data58 !== "boolean")){
const err204 = {instancePath:instancePath+"/with/" + key38.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/14/then/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[14].then.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
}
else {
const err205 = {instancePath:instancePath+"/with",schemaPath:"#/allOf/14/then/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
}
}
if(data.as !== undefined){
let data59 = data.as;
if(data59 && typeof data59 == "object" && !Array.isArray(data59)){
for(const key39 in data59){
const _errs255 = errors;
if(typeof key39 === "string"){
if(!pattern2.test(key39)){
const err206 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key39};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
var valid69 = _errs255 === errors;
if(!valid69){
const err207 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key39},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
}
for(const key40 in data59){
let data60 = data59[key40];
if(typeof data60 === "string"){
if(!pattern2.test(data60)){
const err208 = {instancePath:instancePath+"/as/" + key40.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/14/then/properties/as/additionalProperties/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
}
else {
const err209 = {instancePath:instancePath+"/as/" + key40.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/14/then/properties/as/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err209];
}
else {
vErrors.push(err209);
}
errors++;
}
}
}
else {
const err210 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
}
}
else {
const err211 = {instancePath,schemaPath:"#/allOf/14/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err211];
}
else {
vErrors.push(err211);
}
errors++;
}
var _valid15 = _errs242 === errors;
valid65 = _valid15;
}
if(!valid65){
const err212 = {instancePath,schemaPath:"#/allOf/14/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
const _errs260 = errors;
let valid71 = true;
const _errs261 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing16;
if((data.observe === undefined) && (missing16 = "observe")){
const err213 = {};
if(vErrors === null){
vErrors = [err213];
}
else {
vErrors.push(err213);
}
errors++;
}
}
var _valid16 = _errs261 === errors;
errors = _errs260;
if(vErrors !== null){
if(_errs260){
vErrors.length = _errs260;
}
else {
vErrors = null;
}
}
if(_valid16){
const _errs262 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.observe === undefined){
const err214 = {instancePath,schemaPath:"#/allOf/15/then/required",keyword:"required",params:{missingProperty: "observe"},message:"must have required property '"+"observe"+"'"};
if(vErrors === null){
vErrors = [err214];
}
else {
vErrors.push(err214);
}
errors++;
}
for(const key41 in data){
if(!(key41 === "observe")){
const err215 = {instancePath,schemaPath:"#/allOf/15/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key41},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err215];
}
else {
vErrors.push(err215);
}
errors++;
}
}
if(data.observe !== undefined){
let data61 = data.observe;
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
if(data61.to === undefined){
const err216 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err216];
}
else {
vErrors.push(err216);
}
errors++;
}
if(data61.report === undefined){
const err217 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err217];
}
else {
vErrors.push(err217);
}
errors++;
}
if(data61.key === undefined){
const err218 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err218];
}
else {
vErrors.push(err218);
}
errors++;
}
if(data61.with === undefined){
const err219 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "with"},message:"must have required property '"+"with"+"'"};
if(vErrors === null){
vErrors = [err219];
}
else {
vErrors.push(err219);
}
errors++;
}
for(const key42 in data61){
if(!(((((key42 === "to") || (key42 === "report")) || (key42 === "key")) || (key42 === "with")) || (key42 === "subject"))){
const err220 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key42},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err220];
}
else {
vErrors.push(err220);
}
errors++;
}
}
if(data61.to !== undefined){
let data62 = data61.to;
if(((typeof data62 !== "string") && (!(typeof data62 == "number"))) && (typeof data62 !== "boolean")){
const err221 = {instancePath:instancePath+"/observe/to",schemaPath:"#/allOf/15/then/properties/observe/properties/to/type",keyword:"type",params:{type: schema12.allOf[15].then.properties.observe.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err221];
}
else {
vErrors.push(err221);
}
errors++;
}
}
if(data61.report !== undefined){
let data63 = data61.report;
if(typeof data63 === "string"){
if(!pattern2.test(data63)){
const err222 = {instancePath:instancePath+"/observe/report",schemaPath:"#/allOf/15/then/properties/observe/properties/report/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err222];
}
else {
vErrors.push(err222);
}
errors++;
}
}
else {
const err223 = {instancePath:instancePath+"/observe/report",schemaPath:"#/allOf/15/then/properties/observe/properties/report/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err223];
}
else {
vErrors.push(err223);
}
errors++;
}
}
if(data61.key !== undefined){
let data64 = data61.key;
if(((typeof data64 !== "string") && (!(typeof data64 == "number"))) && (typeof data64 !== "boolean")){
const err224 = {instancePath:instancePath+"/observe/key",schemaPath:"#/allOf/15/then/properties/observe/properties/key/type",keyword:"type",params:{type: schema12.allOf[15].then.properties.observe.properties.key.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err224];
}
else {
vErrors.push(err224);
}
errors++;
}
}
if(data61.with !== undefined){
let data65 = data61.with;
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
for(const key43 in data65){
const _errs276 = errors;
if(typeof key43 === "string"){
if(!pattern2.test(key43)){
const err225 = {instancePath:instancePath+"/observe/with",schemaPath:"#/allOf/15/then/properties/observe/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key43};
if(vErrors === null){
vErrors = [err225];
}
else {
vErrors.push(err225);
}
errors++;
}
}
var valid74 = _errs276 === errors;
if(!valid74){
const err226 = {instancePath:instancePath+"/observe/with",schemaPath:"#/allOf/15/then/properties/observe/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key43},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err226];
}
else {
vErrors.push(err226);
}
errors++;
}
}
for(const key44 in data65){
let data66 = data65[key44];
if(((typeof data66 !== "string") && (!(typeof data66 == "number"))) && (typeof data66 !== "boolean")){
const err227 = {instancePath:instancePath+"/observe/with/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/15/then/properties/observe/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[15].then.properties.observe.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err227];
}
else {
vErrors.push(err227);
}
errors++;
}
}
}
else {
const err228 = {instancePath:instancePath+"/observe/with",schemaPath:"#/allOf/15/then/properties/observe/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err228];
}
else {
vErrors.push(err228);
}
errors++;
}
}
if(data61.subject !== undefined){
let data67 = data61.subject;
if(((typeof data67 !== "string") && (!(typeof data67 == "number"))) && (typeof data67 !== "boolean")){
const err229 = {instancePath:instancePath+"/observe/subject",schemaPath:"#/allOf/15/then/properties/observe/properties/subject/type",keyword:"type",params:{type: schema12.allOf[15].then.properties.observe.properties.subject.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err229];
}
else {
vErrors.push(err229);
}
errors++;
}
}
}
else {
const err230 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err230];
}
else {
vErrors.push(err230);
}
errors++;
}
}
}
else {
const err231 = {instancePath,schemaPath:"#/allOf/15/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err231];
}
else {
vErrors.push(err231);
}
errors++;
}
var _valid16 = _errs262 === errors;
valid71 = _valid16;
}
if(!valid71){
const err232 = {instancePath,schemaPath:"#/allOf/15/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err232];
}
else {
vErrors.push(err232);
}
errors++;
}
const _errs283 = errors;
let valid76 = true;
const _errs284 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing17;
if((data.withdraw === undefined) && (missing17 = "withdraw")){
const err233 = {};
if(vErrors === null){
vErrors = [err233];
}
else {
vErrors.push(err233);
}
errors++;
}
}
var _valid17 = _errs284 === errors;
errors = _errs283;
if(vErrors !== null){
if(_errs283){
vErrors.length = _errs283;
}
else {
vErrors = null;
}
}
if(_valid17){
const _errs285 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.withdraw === undefined){
const err234 = {instancePath,schemaPath:"#/allOf/16/then/required",keyword:"required",params:{missingProperty: "withdraw"},message:"must have required property '"+"withdraw"+"'"};
if(vErrors === null){
vErrors = [err234];
}
else {
vErrors.push(err234);
}
errors++;
}
for(const key45 in data){
if(!(key45 === "withdraw")){
const err235 = {instancePath,schemaPath:"#/allOf/16/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key45},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err235];
}
else {
vErrors.push(err235);
}
errors++;
}
}
if(data.withdraw !== undefined){
let data68 = data.withdraw;
if(data68 && typeof data68 == "object" && !Array.isArray(data68)){
if(data68.to === undefined){
const err236 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err236];
}
else {
vErrors.push(err236);
}
errors++;
}
if(data68.report === undefined){
const err237 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err237];
}
else {
vErrors.push(err237);
}
errors++;
}
for(const key46 in data68){
if(!(((key46 === "to") || (key46 === "report")) || (key46 === "key"))){
const err238 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key46},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err238];
}
else {
vErrors.push(err238);
}
errors++;
}
}
if(data68.to !== undefined){
let data69 = data68.to;
if(((typeof data69 !== "string") && (!(typeof data69 == "number"))) && (typeof data69 !== "boolean")){
const err239 = {instancePath:instancePath+"/withdraw/to",schemaPath:"#/allOf/16/then/properties/withdraw/properties/to/type",keyword:"type",params:{type: schema12.allOf[16].then.properties.withdraw.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err239];
}
else {
vErrors.push(err239);
}
errors++;
}
}
if(data68.report !== undefined){
let data70 = data68.report;
if(typeof data70 === "string"){
if(!pattern2.test(data70)){
const err240 = {instancePath:instancePath+"/withdraw/report",schemaPath:"#/allOf/16/then/properties/withdraw/properties/report/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err240];
}
else {
vErrors.push(err240);
}
errors++;
}
}
else {
const err241 = {instancePath:instancePath+"/withdraw/report",schemaPath:"#/allOf/16/then/properties/withdraw/properties/report/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err241];
}
else {
vErrors.push(err241);
}
errors++;
}
}
if(data68.key !== undefined){
let data71 = data68.key;
if(((typeof data71 !== "string") && (!(typeof data71 == "number"))) && (typeof data71 !== "boolean")){
const err242 = {instancePath:instancePath+"/withdraw/key",schemaPath:"#/allOf/16/then/properties/withdraw/properties/key/type",keyword:"type",params:{type: schema12.allOf[16].then.properties.withdraw.properties.key.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err242];
}
else {
vErrors.push(err242);
}
errors++;
}
}
}
else {
const err243 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err243];
}
else {
vErrors.push(err243);
}
errors++;
}
}
}
else {
const err244 = {instancePath,schemaPath:"#/allOf/16/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err244];
}
else {
vErrors.push(err244);
}
errors++;
}
var _valid17 = _errs285 === errors;
valid76 = _valid17;
}
if(!valid76){
const err245 = {instancePath,schemaPath:"#/allOf/16/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err245];
}
else {
vErrors.push(err245);
}
errors++;
}
const _errs298 = errors;
let valid79 = true;
const _errs299 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing18;
if((data.forget === undefined) && (missing18 = "forget")){
const err246 = {};
if(vErrors === null){
vErrors = [err246];
}
else {
vErrors.push(err246);
}
errors++;
}
}
var _valid18 = _errs299 === errors;
errors = _errs298;
if(vErrors !== null){
if(_errs298){
vErrors.length = _errs298;
}
else {
vErrors = null;
}
}
if(_valid18){
const _errs300 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.forget === undefined){
const err247 = {instancePath,schemaPath:"#/allOf/17/then/required",keyword:"required",params:{missingProperty: "forget"},message:"must have required property '"+"forget"+"'"};
if(vErrors === null){
vErrors = [err247];
}
else {
vErrors.push(err247);
}
errors++;
}
for(const key47 in data){
if(!(key47 === "forget")){
const err248 = {instancePath,schemaPath:"#/allOf/17/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key47},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err248];
}
else {
vErrors.push(err248);
}
errors++;
}
}
if(data.forget !== undefined){
let data72 = data.forget;
if(data72 && typeof data72 == "object" && !Array.isArray(data72)){
if(data72.to === undefined){
const err249 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err249];
}
else {
vErrors.push(err249);
}
errors++;
}
if(data72.report === undefined){
const err250 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err250];
}
else {
vErrors.push(err250);
}
errors++;
}
for(const key48 in data72){
if(!(((key48 === "to") || (key48 === "report")) || (key48 === "key"))){
const err251 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key48},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err251];
}
else {
vErrors.push(err251);
}
errors++;
}
}
if(data72.to !== undefined){
let data73 = data72.to;
if(((typeof data73 !== "string") && (!(typeof data73 == "number"))) && (typeof data73 !== "boolean")){
const err252 = {instancePath:instancePath+"/forget/to",schemaPath:"#/allOf/17/then/properties/forget/properties/to/type",keyword:"type",params:{type: schema12.allOf[17].then.properties.forget.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err252];
}
else {
vErrors.push(err252);
}
errors++;
}
}
if(data72.report !== undefined){
let data74 = data72.report;
if(typeof data74 === "string"){
if(!pattern2.test(data74)){
const err253 = {instancePath:instancePath+"/forget/report",schemaPath:"#/allOf/17/then/properties/forget/properties/report/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err253];
}
else {
vErrors.push(err253);
}
errors++;
}
}
else {
const err254 = {instancePath:instancePath+"/forget/report",schemaPath:"#/allOf/17/then/properties/forget/properties/report/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err254];
}
else {
vErrors.push(err254);
}
errors++;
}
}
if(data72.key !== undefined){
let data75 = data72.key;
if(((typeof data75 !== "string") && (!(typeof data75 == "number"))) && (typeof data75 !== "boolean")){
const err255 = {instancePath:instancePath+"/forget/key",schemaPath:"#/allOf/17/then/properties/forget/properties/key/type",keyword:"type",params:{type: schema12.allOf[17].then.properties.forget.properties.key.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err255];
}
else {
vErrors.push(err255);
}
errors++;
}
}
}
else {
const err256 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err256];
}
else {
vErrors.push(err256);
}
errors++;
}
}
}
else {
const err257 = {instancePath,schemaPath:"#/allOf/17/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err257];
}
else {
vErrors.push(err257);
}
errors++;
}
var _valid18 = _errs300 === errors;
valid79 = _valid18;
}
if(!valid79){
const err258 = {instancePath,schemaPath:"#/allOf/17/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err258];
}
else {
vErrors.push(err258);
}
errors++;
}
const _errs313 = errors;
let valid82 = true;
const _errs314 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing19;
if((data.replaceMemory === undefined) && (missing19 = "replaceMemory")){
const err259 = {};
if(vErrors === null){
vErrors = [err259];
}
else {
vErrors.push(err259);
}
errors++;
}
}
var _valid19 = _errs314 === errors;
errors = _errs313;
if(vErrors !== null){
if(_errs313){
vErrors.length = _errs313;
}
else {
vErrors = null;
}
}
if(_valid19){
const _errs315 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.replaceMemory === undefined){
const err260 = {instancePath,schemaPath:"#/allOf/18/then/required",keyword:"required",params:{missingProperty: "replaceMemory"},message:"must have required property '"+"replaceMemory"+"'"};
if(vErrors === null){
vErrors = [err260];
}
else {
vErrors.push(err260);
}
errors++;
}
for(const key49 in data){
if(!(key49 === "replaceMemory")){
const err261 = {instancePath,schemaPath:"#/allOf/18/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key49},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err261];
}
else {
vErrors.push(err261);
}
errors++;
}
}
if(data.replaceMemory !== undefined){
let data76 = data.replaceMemory;
if(data76 && typeof data76 == "object" && !Array.isArray(data76)){
if(data76.to === undefined){
const err262 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err262];
}
else {
vErrors.push(err262);
}
errors++;
}
if(data76.report === undefined){
const err263 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err263];
}
else {
vErrors.push(err263);
}
errors++;
}
if(data76.key === undefined){
const err264 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err264];
}
else {
vErrors.push(err264);
}
errors++;
}
if(data76.with === undefined){
const err265 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "with"},message:"must have required property '"+"with"+"'"};
if(vErrors === null){
vErrors = [err265];
}
else {
vErrors.push(err265);
}
errors++;
}
for(const key50 in data76){
if(!((((key50 === "to") || (key50 === "report")) || (key50 === "key")) || (key50 === "with"))){
const err266 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key50},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err266];
}
else {
vErrors.push(err266);
}
errors++;
}
}
if(data76.to !== undefined){
let data77 = data76.to;
if(((typeof data77 !== "string") && (!(typeof data77 == "number"))) && (typeof data77 !== "boolean")){
const err267 = {instancePath:instancePath+"/replaceMemory/to",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/to/type",keyword:"type",params:{type: schema12.allOf[18].then.properties.replaceMemory.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err267];
}
else {
vErrors.push(err267);
}
errors++;
}
}
if(data76.report !== undefined){
let data78 = data76.report;
if(typeof data78 === "string"){
if(!pattern2.test(data78)){
const err268 = {instancePath:instancePath+"/replaceMemory/report",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/report/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err268];
}
else {
vErrors.push(err268);
}
errors++;
}
}
else {
const err269 = {instancePath:instancePath+"/replaceMemory/report",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/report/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err269];
}
else {
vErrors.push(err269);
}
errors++;
}
}
if(data76.key !== undefined){
let data79 = data76.key;
if(((typeof data79 !== "string") && (!(typeof data79 == "number"))) && (typeof data79 !== "boolean")){
const err270 = {instancePath:instancePath+"/replaceMemory/key",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/key/type",keyword:"type",params:{type: schema12.allOf[18].then.properties.replaceMemory.properties.key.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err270];
}
else {
vErrors.push(err270);
}
errors++;
}
}
if(data76.with !== undefined){
let data80 = data76.with;
if(data80 && typeof data80 == "object" && !Array.isArray(data80)){
for(const key51 in data80){
const _errs329 = errors;
if(typeof key51 === "string"){
if(!pattern2.test(key51)){
const err271 = {instancePath:instancePath+"/replaceMemory/with",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key51};
if(vErrors === null){
vErrors = [err271];
}
else {
vErrors.push(err271);
}
errors++;
}
}
var valid85 = _errs329 === errors;
if(!valid85){
const err272 = {instancePath:instancePath+"/replaceMemory/with",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key51},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err272];
}
else {
vErrors.push(err272);
}
errors++;
}
}
for(const key52 in data80){
let data81 = data80[key52];
if(((typeof data81 !== "string") && (!(typeof data81 == "number"))) && (typeof data81 !== "boolean")){
const err273 = {instancePath:instancePath+"/replaceMemory/with/" + key52.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[18].then.properties.replaceMemory.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err273];
}
else {
vErrors.push(err273);
}
errors++;
}
}
}
else {
const err274 = {instancePath:instancePath+"/replaceMemory/with",schemaPath:"#/allOf/18/then/properties/replaceMemory/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err274];
}
else {
vErrors.push(err274);
}
errors++;
}
}
}
else {
const err275 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err275];
}
else {
vErrors.push(err275);
}
errors++;
}
}
}
else {
const err276 = {instancePath,schemaPath:"#/allOf/18/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err276];
}
else {
vErrors.push(err276);
}
errors++;
}
var _valid19 = _errs315 === errors;
valid82 = _valid19;
}
if(!valid82){
const err277 = {instancePath,schemaPath:"#/allOf/18/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err277];
}
else {
vErrors.push(err277);
}
errors++;
}
const _errs334 = errors;
let valid87 = true;
const _errs335 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing20;
if((data.fabricate === undefined) && (missing20 = "fabricate")){
const err278 = {};
if(vErrors === null){
vErrors = [err278];
}
else {
vErrors.push(err278);
}
errors++;
}
}
var _valid20 = _errs335 === errors;
errors = _errs334;
if(vErrors !== null){
if(_errs334){
vErrors.length = _errs334;
}
else {
vErrors = null;
}
}
if(_valid20){
const _errs336 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.fabricate === undefined){
const err279 = {instancePath,schemaPath:"#/allOf/19/then/required",keyword:"required",params:{missingProperty: "fabricate"},message:"must have required property '"+"fabricate"+"'"};
if(vErrors === null){
vErrors = [err279];
}
else {
vErrors.push(err279);
}
errors++;
}
for(const key53 in data){
if(!(key53 === "fabricate")){
const err280 = {instancePath,schemaPath:"#/allOf/19/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key53},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err280];
}
else {
vErrors.push(err280);
}
errors++;
}
}
if(data.fabricate !== undefined){
let data82 = data.fabricate;
if(data82 && typeof data82 == "object" && !Array.isArray(data82)){
if(data82.to === undefined){
const err281 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err281];
}
else {
vErrors.push(err281);
}
errors++;
}
if(data82.report === undefined){
const err282 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err282];
}
else {
vErrors.push(err282);
}
errors++;
}
if(data82.key === undefined){
const err283 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err283];
}
else {
vErrors.push(err283);
}
errors++;
}
if(data82.with === undefined){
const err284 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "with"},message:"must have required property '"+"with"+"'"};
if(vErrors === null){
vErrors = [err284];
}
else {
vErrors.push(err284);
}
errors++;
}
for(const key54 in data82){
if(!((((key54 === "to") || (key54 === "report")) || (key54 === "key")) || (key54 === "with"))){
const err285 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key54},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err285];
}
else {
vErrors.push(err285);
}
errors++;
}
}
if(data82.to !== undefined){
let data83 = data82.to;
if(((typeof data83 !== "string") && (!(typeof data83 == "number"))) && (typeof data83 !== "boolean")){
const err286 = {instancePath:instancePath+"/fabricate/to",schemaPath:"#/allOf/19/then/properties/fabricate/properties/to/type",keyword:"type",params:{type: schema12.allOf[19].then.properties.fabricate.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err286];
}
else {
vErrors.push(err286);
}
errors++;
}
}
if(data82.report !== undefined){
let data84 = data82.report;
if(typeof data84 === "string"){
if(!pattern2.test(data84)){
const err287 = {instancePath:instancePath+"/fabricate/report",schemaPath:"#/allOf/19/then/properties/fabricate/properties/report/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err287];
}
else {
vErrors.push(err287);
}
errors++;
}
}
else {
const err288 = {instancePath:instancePath+"/fabricate/report",schemaPath:"#/allOf/19/then/properties/fabricate/properties/report/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err288];
}
else {
vErrors.push(err288);
}
errors++;
}
}
if(data82.key !== undefined){
let data85 = data82.key;
if(((typeof data85 !== "string") && (!(typeof data85 == "number"))) && (typeof data85 !== "boolean")){
const err289 = {instancePath:instancePath+"/fabricate/key",schemaPath:"#/allOf/19/then/properties/fabricate/properties/key/type",keyword:"type",params:{type: schema12.allOf[19].then.properties.fabricate.properties.key.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err289];
}
else {
vErrors.push(err289);
}
errors++;
}
}
if(data82.with !== undefined){
let data86 = data82.with;
if(data86 && typeof data86 == "object" && !Array.isArray(data86)){
for(const key55 in data86){
const _errs350 = errors;
if(typeof key55 === "string"){
if(!pattern2.test(key55)){
const err290 = {instancePath:instancePath+"/fabricate/with",schemaPath:"#/allOf/19/then/properties/fabricate/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key55};
if(vErrors === null){
vErrors = [err290];
}
else {
vErrors.push(err290);
}
errors++;
}
}
var valid90 = _errs350 === errors;
if(!valid90){
const err291 = {instancePath:instancePath+"/fabricate/with",schemaPath:"#/allOf/19/then/properties/fabricate/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key55},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err291];
}
else {
vErrors.push(err291);
}
errors++;
}
}
for(const key56 in data86){
let data87 = data86[key56];
if(((typeof data87 !== "string") && (!(typeof data87 == "number"))) && (typeof data87 !== "boolean")){
const err292 = {instancePath:instancePath+"/fabricate/with/" + key56.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/allOf/19/then/properties/fabricate/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.allOf[19].then.properties.fabricate.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err292];
}
else {
vErrors.push(err292);
}
errors++;
}
}
}
else {
const err293 = {instancePath:instancePath+"/fabricate/with",schemaPath:"#/allOf/19/then/properties/fabricate/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err293];
}
else {
vErrors.push(err293);
}
errors++;
}
}
}
else {
const err294 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err294];
}
else {
vErrors.push(err294);
}
errors++;
}
}
}
else {
const err295 = {instancePath,schemaPath:"#/allOf/19/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err295];
}
else {
vErrors.push(err295);
}
errors++;
}
var _valid20 = _errs336 === errors;
valid87 = _valid20;
}
if(!valid87){
const err296 = {instancePath,schemaPath:"#/allOf/19/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err296];
}
else {
vErrors.push(err296);
}
errors++;
}
const _errs355 = errors;
let valid92 = true;
const _errs356 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing21;
if((data.restoreMemory === undefined) && (missing21 = "restoreMemory")){
const err297 = {};
if(vErrors === null){
vErrors = [err297];
}
else {
vErrors.push(err297);
}
errors++;
}
}
var _valid21 = _errs356 === errors;
errors = _errs355;
if(vErrors !== null){
if(_errs355){
vErrors.length = _errs355;
}
else {
vErrors = null;
}
}
if(_valid21){
const _errs357 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.restoreMemory === undefined){
const err298 = {instancePath,schemaPath:"#/allOf/20/then/required",keyword:"required",params:{missingProperty: "restoreMemory"},message:"must have required property '"+"restoreMemory"+"'"};
if(vErrors === null){
vErrors = [err298];
}
else {
vErrors.push(err298);
}
errors++;
}
for(const key57 in data){
if(!(key57 === "restoreMemory")){
const err299 = {instancePath,schemaPath:"#/allOf/20/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key57},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err299];
}
else {
vErrors.push(err299);
}
errors++;
}
}
if(data.restoreMemory !== undefined){
let data88 = data.restoreMemory;
if(data88 && typeof data88 == "object" && !Array.isArray(data88)){
if(data88.to === undefined){
const err300 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err300];
}
else {
vErrors.push(err300);
}
errors++;
}
if(data88.report === undefined){
const err301 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err301];
}
else {
vErrors.push(err301);
}
errors++;
}
if(data88.key === undefined){
const err302 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err302];
}
else {
vErrors.push(err302);
}
errors++;
}
for(const key58 in data88){
if(!(((key58 === "to") || (key58 === "report")) || (key58 === "key"))){
const err303 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key58},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err303];
}
else {
vErrors.push(err303);
}
errors++;
}
}
if(data88.to !== undefined){
let data89 = data88.to;
if(((typeof data89 !== "string") && (!(typeof data89 == "number"))) && (typeof data89 !== "boolean")){
const err304 = {instancePath:instancePath+"/restoreMemory/to",schemaPath:"#/allOf/20/then/properties/restoreMemory/properties/to/type",keyword:"type",params:{type: schema12.allOf[20].then.properties.restoreMemory.properties.to.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err304];
}
else {
vErrors.push(err304);
}
errors++;
}
}
if(data88.report !== undefined){
let data90 = data88.report;
if(typeof data90 === "string"){
if(!pattern2.test(data90)){
const err305 = {instancePath:instancePath+"/restoreMemory/report",schemaPath:"#/allOf/20/then/properties/restoreMemory/properties/report/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err305];
}
else {
vErrors.push(err305);
}
errors++;
}
}
else {
const err306 = {instancePath:instancePath+"/restoreMemory/report",schemaPath:"#/allOf/20/then/properties/restoreMemory/properties/report/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err306];
}
else {
vErrors.push(err306);
}
errors++;
}
}
if(data88.key !== undefined){
let data91 = data88.key;
if(((typeof data91 !== "string") && (!(typeof data91 == "number"))) && (typeof data91 !== "boolean")){
const err307 = {instancePath:instancePath+"/restoreMemory/key",schemaPath:"#/allOf/20/then/properties/restoreMemory/properties/key/type",keyword:"type",params:{type: schema12.allOf[20].then.properties.restoreMemory.properties.key.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err307];
}
else {
vErrors.push(err307);
}
errors++;
}
}
}
else {
const err308 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err308];
}
else {
vErrors.push(err308);
}
errors++;
}
}
}
else {
const err309 = {instancePath,schemaPath:"#/allOf/20/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err309];
}
else {
vErrors.push(err309);
}
errors++;
}
var _valid21 = _errs357 === errors;
valid92 = _valid21;
}
if(!valid92){
const err310 = {instancePath,schemaPath:"#/allOf/20/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err310];
}
else {
vErrors.push(err310);
}
errors++;
}
const _errs370 = errors;
let valid95 = true;
const _errs371 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing22;
if((data.validate === undefined) && (missing22 = "validate")){
const err311 = {};
if(vErrors === null){
vErrors = [err311];
}
else {
vErrors.push(err311);
}
errors++;
}
}
var _valid22 = _errs371 === errors;
errors = _errs370;
if(vErrors !== null){
if(_errs370){
vErrors.length = _errs370;
}
else {
vErrors = null;
}
}
if(_valid22){
const _errs372 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.validate === undefined){
const err312 = {instancePath,schemaPath:"#/allOf/21/then/required",keyword:"required",params:{missingProperty: "validate"},message:"must have required property '"+"validate"+"'"};
if(vErrors === null){
vErrors = [err312];
}
else {
vErrors.push(err312);
}
errors++;
}
for(const key59 in data){
if(!(key59 === "validate")){
const err313 = {instancePath,schemaPath:"#/allOf/21/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key59},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err313];
}
else {
vErrors.push(err313);
}
errors++;
}
}
if(data.validate !== undefined){
if(true !== data.validate){
const err314 = {instancePath:instancePath+"/validate",schemaPath:"#/allOf/21/then/properties/validate/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err314];
}
else {
vErrors.push(err314);
}
errors++;
}
}
}
else {
const err315 = {instancePath,schemaPath:"#/allOf/21/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err315];
}
else {
vErrors.push(err315);
}
errors++;
}
var _valid22 = _errs372 === errors;
valid95 = _valid22;
}
if(!valid95){
const err316 = {instancePath,schemaPath:"#/allOf/21/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err316];
}
else {
vErrors.push(err316);
}
errors++;
}
const _errs377 = errors;
let valid97 = true;
const _errs378 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing23;
if((data.evaluateEnd === undefined) && (missing23 = "evaluateEnd")){
const err317 = {};
if(vErrors === null){
vErrors = [err317];
}
else {
vErrors.push(err317);
}
errors++;
}
}
var _valid23 = _errs378 === errors;
errors = _errs377;
if(vErrors !== null){
if(_errs377){
vErrors.length = _errs377;
}
else {
vErrors = null;
}
}
if(_valid23){
const _errs379 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.evaluateEnd === undefined){
const err318 = {instancePath,schemaPath:"#/allOf/22/then/required",keyword:"required",params:{missingProperty: "evaluateEnd"},message:"must have required property '"+"evaluateEnd"+"'"};
if(vErrors === null){
vErrors = [err318];
}
else {
vErrors.push(err318);
}
errors++;
}
for(const key60 in data){
if(!(key60 === "evaluateEnd")){
const err319 = {instancePath,schemaPath:"#/allOf/22/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key60},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err319];
}
else {
vErrors.push(err319);
}
errors++;
}
}
if(data.evaluateEnd !== undefined){
let data93 = data.evaluateEnd;
if(typeof data93 === "string"){
if(func4(data93) < 1){
const err320 = {instancePath:instancePath+"/evaluateEnd",schemaPath:"#/allOf/22/then/properties/evaluateEnd/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err320];
}
else {
vErrors.push(err320);
}
errors++;
}
}
else {
const err321 = {instancePath:instancePath+"/evaluateEnd",schemaPath:"#/allOf/22/then/properties/evaluateEnd/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err321];
}
else {
vErrors.push(err321);
}
errors++;
}
}
}
else {
const err322 = {instancePath,schemaPath:"#/allOf/22/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err322];
}
else {
vErrors.push(err322);
}
errors++;
}
var _valid23 = _errs379 === errors;
valid97 = _valid23;
}
if(!valid97){
const err323 = {instancePath,schemaPath:"#/allOf/22/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err323];
}
else {
vErrors.push(err323);
}
errors++;
}
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key61 in data){
if(!(func2.call(schema12.properties, key61))){
const err324 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key61},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err324];
}
else {
vErrors.push(err324);
}
errors++;
}
}
}
else {
const err325 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err325];
}
else {
vErrors.push(err325);
}
errors++;
}
validate11.errors = vErrors;
return errors === 0;
}


function validate10(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.ruleset === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema11.properties, key0))){
const err2 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err3 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data1 = data.ruleset;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err4 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
if(data1.version === undefined){
const err5 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
const err6 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err7 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
else {
const err8 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
const err9 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
else {
const err10 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err11 = {instancePath:instancePath+"/ruleset/title",schemaPath:"#/properties/ruleset/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
}
else {
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
if(data.open !== undefined){
let data5 = data.open;
if(Array.isArray(data5)){
const len0 = data5.length;
for(let i0=0; i0<len0; i0++){
if(typeof data5[i0] !== "string"){
const err13 = {instancePath:instancePath+"/open/" + i0,schemaPath:"#/properties/open/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
}
else {
const err14 = {instancePath:instancePath+"/open",schemaPath:"#/properties/open/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data.uses !== undefined){
let data7 = data.uses;
if(Array.isArray(data7)){
const len1 = data7.length;
for(let i1=0; i1<len1; i1++){
let data8 = data7[i1];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(data8.pattern === undefined){
const err15 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/required",keyword:"required",params:{missingProperty: "pattern"},message:"must have required property '"+"pattern"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
for(const key2 in data8){
if(!((key2 === "pattern") || (key2 === "with"))){
const err16 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
if(data8.pattern !== undefined){
let data9 = data8.pattern;
if(typeof data9 === "string"){
if(!pattern2.test(data9)){
const err17 = {instancePath:instancePath+"/uses/" + i1+"/pattern",schemaPath:"#/properties/uses/items/properties/pattern/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
else {
const err18 = {instancePath:instancePath+"/uses/" + i1+"/pattern",schemaPath:"#/properties/uses/items/properties/pattern/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data8.with !== undefined){
let data10 = data8.with;
if(!(data10 && typeof data10 == "object" && !Array.isArray(data10))){
const err19 = {instancePath:instancePath+"/uses/" + i1+"/with",schemaPath:"#/properties/uses/items/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
}
else {
const err20 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
}
else {
const err21 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data.seats !== undefined){
let data11 = data.seats;
if(Array.isArray(data11)){
if(data11.length < 1){
const err22 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
const len2 = data11.length;
for(let i2=0; i2<len2; i2++){
let data12 = data11[i2];
if(typeof data12 === "string"){
if(!pattern2.test(data12)){
const err23 = {instancePath:instancePath+"/seats/" + i2,schemaPath:"#/properties/seats/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
else {
const err24 = {instancePath:instancePath+"/seats/" + i2,schemaPath:"#/properties/seats/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
let i3 = data11.length;
let j0;
if(i3 > 1){
const indices0 = {};
for(;i3--;){
let item0 = data11[i3];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
const err25 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/uniqueItems",keyword:"uniqueItems",params:{i: i3, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i3+" are identical)"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
break;
}
indices0[item0] = i3;
}
}
}
else {
const err26 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.enums !== undefined){
let data13 = data.enums;
if(data13 && typeof data13 == "object" && !Array.isArray(data13)){
for(const key3 in data13){
const _errs31 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err27 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
var valid10 = _errs31 === errors;
if(!valid10){
const err28 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
for(const key4 in data13){
let data14 = data13[key4];
if(Array.isArray(data14)){
if(data14.length < 1){
const err29 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
const len3 = data14.length;
for(let i4=0; i4<len3; i4++){
let data15 = data14[i4];
if(typeof data15 === "string"){
if(!pattern5.test(data15)){
const err30 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i4,schemaPath:"#/properties/enums/additionalProperties/items/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9_./-]+$"},message:"must match pattern \""+"^[A-Za-z0-9_./-]+$"+"\""};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
else {
const err31 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i4,schemaPath:"#/properties/enums/additionalProperties/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
let i5 = data14.length;
let j1;
if(i5 > 1){
const indices1 = {};
for(;i5--;){
let item1 = data14[i5];
if(typeof item1 !== "string"){
continue;
}
if(typeof indices1[item1] == "number"){
j1 = indices1[item1];
const err32 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i5, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
break;
}
indices1[item1] = i5;
}
}
}
else {
const err33 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
}
else {
const err34 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data.tables !== undefined){
let data16 = data.tables;
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
for(const key5 in data16){
const _errs39 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err35 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
var valid15 = _errs39 === errors;
if(!valid15){
const err36 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
}
else {
const err37 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
if(data.space !== undefined){
let data17 = data.space;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.grid === undefined){
const err38 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "grid"},message:"must have required property '"+"grid"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key6 in data17){
if(!(func2.call(schema11.properties.space.properties, key6))){
const err39 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
if(data17.grid !== undefined){
let data18 = data17.grid;
if(!((data18 === "square") || (data18 === "none"))){
const err40 = {instancePath:instancePath+"/space/grid",schemaPath:"#/properties/space/properties/grid/enum",keyword:"enum",params:{allowedValues: schema11.properties.space.properties.grid.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data17.adjacency !== undefined){
let data19 = data17.adjacency;
if(!((data19 === 4) || (data19 === 8))){
const err41 = {instancePath:instancePath+"/space/adjacency",schemaPath:"#/properties/space/properties/adjacency/enum",keyword:"enum",params:{allowedValues: schema11.properties.space.properties.adjacency.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data17.corners !== undefined){
let data20 = data17.corners;
if(!((data20 === "open") || (data20 === "closed"))){
const err42 = {instancePath:instancePath+"/space/corners",schemaPath:"#/properties/space/properties/corners/enum",keyword:"enum",params:{allowedValues: schema11.properties.space.properties.corners.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data17.unit !== undefined){
let data21 = data17.unit;
if(!((typeof data21 == "number") && (!(data21 % 1) && !isNaN(data21)))){
const err43 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
if(typeof data21 == "number"){
if(data21 < 1 || isNaN(data21)){
const err44 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
}
if(data17.increment !== undefined){
let data22 = data17.increment;
if(!((typeof data22 == "number") && (!(data22 % 1) && !isNaN(data22)))){
const err45 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
if(typeof data22 == "number"){
if(data22 < 1 || isNaN(data22)){
const err46 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
}
if(data17.vertical !== undefined){
if(typeof data17.vertical !== "boolean"){
const err47 = {instancePath:instancePath+"/space/vertical",schemaPath:"#/properties/space/properties/vertical/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
if(data17.width !== undefined){
let data24 = data17.width;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
const err48 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
const err49 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
}
if(data17.height !== undefined){
let data25 = data17.height;
if(!((typeof data25 == "number") && (!(data25 % 1) && !isNaN(data25)))){
const err50 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
if(typeof data25 == "number"){
if(data25 < 1 || isNaN(data25)){
const err51 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
}
if(data17.layers !== undefined){
let data26 = data17.layers;
if(data26 && typeof data26 == "object" && !Array.isArray(data26)){
for(const key7 in data26){
const _errs59 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err52 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
var valid17 = _errs59 === errors;
if(!valid17){
const err53 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
for(const key8 in data26){
let data27 = data26[key8];
if(data27 && typeof data27 == "object" && !Array.isArray(data27)){
if(data27.type === undefined){
const err54 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
if(data27.default === undefined){
const err55 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "default"},message:"must have required property '"+"default"+"'"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
for(const key9 in data27){
if(!(((((key9 === "type") || (key9 === "default")) || (key9 === "mutable")) || (key9 === "doc")) || (key9 === "public"))){
const err56 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
if(data27.type !== undefined){
if(typeof data27.type !== "string"){
const err57 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
if(data27.mutable !== undefined){
if(typeof data27.mutable !== "boolean"){
const err58 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/mutable",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/mutable/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
if(data27.doc !== undefined){
if(typeof data27.doc !== "string"){
const err59 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data27.public !== undefined){
if(typeof data27.public !== "boolean"){
const err60 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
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
else {
const err61 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
}
else {
const err62 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
if(data17.blocksMove !== undefined){
let data32 = data17.blocksMove;
if(((typeof data32 !== "string") && (!(typeof data32 == "number"))) && (typeof data32 !== "boolean")){
const err63 = {instancePath:instancePath+"/space/blocksMove",schemaPath:"#/properties/space/properties/blocksMove/type",keyword:"type",params:{type: schema11.properties.space.properties.blocksMove.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
if(data17.blocksSight !== undefined){
let data33 = data17.blocksSight;
if(((typeof data33 !== "string") && (!(typeof data33 == "number"))) && (typeof data33 !== "boolean")){
const err64 = {instancePath:instancePath+"/space/blocksSight",schemaPath:"#/properties/space/properties/blocksSight/type",keyword:"type",params:{type: schema11.properties.space.properties.blocksSight.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
}
if(data17.size !== undefined){
let data34 = data17.size;
if(data34 && typeof data34 == "object" && !Array.isArray(data34)){
for(const key10 in data34){
if(!((key10 === "min") || (key10 === "max"))){
const err65 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data34.min !== undefined){
let data35 = data34.min;
if(Array.isArray(data35)){
if(data35.length > 3){
const err66 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
if(data35.length < 2){
const err67 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
const len4 = data35.length;
for(let i6=0; i6<len4; i6++){
let data36 = data35[i6];
if(!((typeof data36 == "number") && (!(data36 % 1) && !isNaN(data36)))){
const err68 = {instancePath:instancePath+"/space/size/min/" + i6,schemaPath:"#/properties/space/properties/size/properties/min/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
if(typeof data36 == "number"){
if(data36 < 1 || isNaN(data36)){
const err69 = {instancePath:instancePath+"/space/size/min/" + i6,schemaPath:"#/properties/space/properties/size/properties/min/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
}
}
else {
const err70 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
if(data34.max !== undefined){
let data37 = data34.max;
if(Array.isArray(data37)){
if(data37.length > 3){
const err71 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
if(data37.length < 2){
const err72 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
const len5 = data37.length;
for(let i7=0; i7<len5; i7++){
let data38 = data37[i7];
if(!((typeof data38 == "number") && (!(data38 % 1) && !isNaN(data38)))){
const err73 = {instancePath:instancePath+"/space/size/max/" + i7,schemaPath:"#/properties/space/properties/size/properties/max/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
if(typeof data38 == "number"){
if(data38 < 1 || isNaN(data38)){
const err74 = {instancePath:instancePath+"/space/size/max/" + i7,schemaPath:"#/properties/space/properties/size/properties/max/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
}
}
else {
const err75 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
}
else {
const err76 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data17.checks !== undefined){
let data39 = data17.checks;
if(Array.isArray(data39)){
const len6 = data39.length;
for(let i8=0; i8<len6; i8++){
let data40 = data39[i8];
if(data40 && typeof data40 == "object" && !Array.isArray(data40)){
if(data40.that === undefined){
const err77 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
if(data40.message === undefined){
const err78 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
for(const key11 in data40){
if(!((key11 === "that") || (key11 === "message"))){
const err79 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
if(data40.that !== undefined){
let data41 = data40.that;
if(((typeof data41 !== "string") && (!(typeof data41 == "number"))) && (typeof data41 !== "boolean")){
const err80 = {instancePath:instancePath+"/space/checks/" + i8+"/that",schemaPath:"#/properties/space/properties/checks/items/properties/that/type",keyword:"type",params:{type: schema11.properties.space.properties.checks.items.properties.that.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
if(data40.message !== undefined){
if(typeof data40.message !== "string"){
const err81 = {instancePath:instancePath+"/space/checks/" + i8+"/message",schemaPath:"#/properties/space/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
}
else {
const err82 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
}
else {
const err83 = {instancePath:instancePath+"/space/checks",schemaPath:"#/properties/space/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
if(data17.places !== undefined){
let data43 = data17.places;
if(Array.isArray(data43)){
const len7 = data43.length;
for(let i9=0; i9<len7; i9++){
let data44 = data43[i9];
if(typeof data44 === "string"){
if(!pattern2.test(data44)){
const err84 = {instancePath:instancePath+"/space/places/" + i9,schemaPath:"#/properties/space/properties/places/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
else {
const err85 = {instancePath:instancePath+"/space/places/" + i9,schemaPath:"#/properties/space/properties/places/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
}
let i10 = data43.length;
let j2;
if(i10 > 1){
const indices2 = {};
for(;i10--;){
let item2 = data43[i10];
if(typeof item2 !== "string"){
continue;
}
if(typeof indices2[item2] == "number"){
j2 = indices2[item2];
const err86 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/uniqueItems",keyword:"uniqueItems",params:{i: i10, j: j2},message:"must NOT have duplicate items (items ## "+j2+" and "+i10+" are identical)"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
break;
}
indices2[item2] = i10;
}
}
}
else {
const err87 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
if(data17.map !== undefined){
let data45 = data17.map;
if(data45 && typeof data45 == "object" && !Array.isArray(data45)){
if(data45.standard === undefined){
const err88 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/required",keyword:"required",params:{missingProperty: "standard"},message:"must have required property '"+"standard"+"'"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
for(const key12 in data45){
if(!((key12 === "standard") || (key12 === "only"))){
const err89 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
if(data45.standard !== undefined){
let data46 = data45.standard;
if(typeof data46 === "string"){
if(!pattern0.test(data46)){
const err90 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
else {
const err91 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
if(data45.only !== undefined){
if(typeof data45.only !== "boolean"){
const err92 = {instancePath:instancePath+"/space/map/only",schemaPath:"#/properties/space/properties/map/properties/only/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
}
else {
const err93 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
if(data17.levels !== undefined){
let data48 = data17.levels;
if(!((typeof data48 == "number") && (!(data48 % 1) && !isNaN(data48)))){
const err94 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
if(typeof data48 == "number"){
if(data48 < 1 || isNaN(data48)){
const err95 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
}
}
}
else {
const err96 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
if(data.globals !== undefined){
let data49 = data.globals;
if(data49 && typeof data49 == "object" && !Array.isArray(data49)){
for(const key13 in data49){
const _errs111 = errors;
if(typeof key13 === "string"){
if(!pattern2.test(key13)){
const err97 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key13};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
}
var valid32 = _errs111 === errors;
if(!valid32){
const err98 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames",keyword:"propertyNames",params:{propertyName: key13},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
for(const key14 in data49){
let data50 = data49[key14];
if((typeof data50 !== "string") && (!(data50 && typeof data50 == "object" && !Array.isArray(data50)))){
const err99 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.type},message:"must be string,object"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
if(data50 && typeof data50 == "object" && !Array.isArray(data50)){
if(data50.type === undefined){
const err100 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
for(const key15 in data50){
if(!(((((key15 === "type") || (key15 === "default")) || (key15 === "init")) || (key15 === "visible")) || (key15 === "doc"))){
const err101 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
if(data50.type !== undefined){
if(typeof data50.type !== "string"){
const err102 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/globals/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
if(data50.init !== undefined){
let data52 = data50.init;
if(((typeof data52 !== "string") && (!(typeof data52 == "number"))) && (typeof data52 !== "boolean")){
const err103 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/globals/additionalProperties/properties/init/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
if(data50.visible !== undefined){
let data53 = data50.visible;
if((((typeof data53 !== "string") && (!(typeof data53 == "number"))) && (typeof data53 !== "boolean")) && (!(data53 && typeof data53 == "object" && !Array.isArray(data53)))){
const err104 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
if(data53 && typeof data53 == "object" && !Array.isArray(data53)){
for(const key16 in data53){
const _errs122 = errors;
if(typeof key16 === "string"){
if(!pattern2.test(key16)){
const err105 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key16};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
}
var valid35 = _errs122 === errors;
if(!valid35){
const err106 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key16},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
for(const key17 in data53){
let data54 = data53[key17];
if(((typeof data54 !== "string") && (!(typeof data54 == "number"))) && (typeof data54 !== "boolean")){
const err107 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key17.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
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
if(data50.doc !== undefined){
if(typeof data50.doc !== "string"){
const err108 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/globals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
}
}
}
}
else {
const err109 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
}
if(data.kinds !== undefined){
let data56 = data.kinds;
if(data56 && typeof data56 == "object" && !Array.isArray(data56)){
for(const key18 in data56){
const _errs130 = errors;
if(typeof key18 === "string"){
if(!pattern2.test(key18)){
const err110 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key18};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
var valid37 = _errs130 === errors;
if(!valid37){
const err111 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames",keyword:"propertyNames",params:{propertyName: key18},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
for(const key19 in data56){
let data57 = data56[key19];
if(data57 && typeof data57 == "object" && !Array.isArray(data57)){
for(const key20 in data57){
if(!(((((((key20 === "doc") || (key20 === "agent")) || (key20 === "visible")) || (key20 === "fields")) || (key20 === "derived")) || (key20 === "checks")) || (key20 === "public"))){
const err112 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key20},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
if(data57.doc !== undefined){
if(typeof data57.doc !== "string"){
const err113 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
if(data57.agent !== undefined){
let data59 = data57.agent;
if(data59 && typeof data59 == "object" && !Array.isArray(data59)){
if(data59.seat === undefined){
const err114 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/required",keyword:"required",params:{missingProperty: "seat"},message:"must have required property '"+"seat"+"'"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
for(const key21 in data59){
if(!((key21 === "seat") || (key21 === "archetype"))){
const err115 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key21},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
}
if(data59.seat !== undefined){
let data60 = data59.seat;
if(typeof data60 === "string"){
if(!pattern2.test(data60)){
const err116 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/properties/seat/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
}
else {
const err117 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/properties/seat/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
if(data59.archetype !== undefined){
let data61 = data59.archetype;
if(((typeof data61 !== "string") && (!(typeof data61 == "number"))) && (typeof data61 !== "boolean")){
const err118 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/archetype",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/properties/archetype/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.agent.properties.archetype.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
}
else {
const err119 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
}
if(data57.visible !== undefined){
let data62 = data57.visible;
if((((typeof data62 !== "string") && (!(typeof data62 == "number"))) && (typeof data62 !== "boolean")) && (!(data62 && typeof data62 == "object" && !Array.isArray(data62)))){
const err120 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
if(data62 && typeof data62 == "object" && !Array.isArray(data62)){
for(const key22 in data62){
const _errs146 = errors;
if(typeof key22 === "string"){
if(!pattern2.test(key22)){
const err121 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key22};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
var valid41 = _errs146 === errors;
if(!valid41){
const err122 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key22},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
for(const key23 in data62){
let data63 = data62[key23];
if(((typeof data63 !== "string") && (!(typeof data63 == "number"))) && (typeof data63 !== "boolean")){
const err123 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key23.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
}
}
if(data57.fields !== undefined){
let data64 = data57.fields;
if(data64 && typeof data64 == "object" && !Array.isArray(data64)){
for(const key24 in data64){
const _errs152 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
const err124 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
var valid43 = _errs152 === errors;
if(!valid43){
const err125 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
for(const key25 in data64){
let data65 = data64[key25];
if((typeof data65 !== "string") && (!(data65 && typeof data65 == "object" && !Array.isArray(data65)))){
const err126 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.type},message:"must be string,object"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
if(data65.type === undefined){
const err127 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
for(const key26 in data65){
if(!((((((key26 === "type") || (key26 === "default")) || (key26 === "init")) || (key26 === "visible")) || (key26 === "doc")) || (key26 === "public"))){
const err128 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key26},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
}
if(data65.type !== undefined){
if(typeof data65.type !== "string"){
const err129 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
}
if(data65.init !== undefined){
let data67 = data65.init;
if(((typeof data67 !== "string") && (!(typeof data67 == "number"))) && (typeof data67 !== "boolean")){
const err130 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/init/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
}
if(data65.visible !== undefined){
let data68 = data65.visible;
if((((typeof data68 !== "string") && (!(typeof data68 == "number"))) && (typeof data68 !== "boolean")) && (!(data68 && typeof data68 == "object" && !Array.isArray(data68)))){
const err131 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
if(data68 && typeof data68 == "object" && !Array.isArray(data68)){
for(const key27 in data68){
const _errs163 = errors;
if(typeof key27 === "string"){
if(!pattern2.test(key27)){
const err132 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key27};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
}
var valid46 = _errs163 === errors;
if(!valid46){
const err133 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key27},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
}
for(const key28 in data68){
let data69 = data68[key28];
if(((typeof data69 !== "string") && (!(typeof data69 == "number"))) && (typeof data69 !== "boolean")){
const err134 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key28.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
}
}
if(data65.doc !== undefined){
if(typeof data65.doc !== "string"){
const err135 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
if(data65.public !== undefined){
if(typeof data65.public !== "boolean"){
const err136 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
}
}
}
}
else {
const err137 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
if(data57.derived !== undefined){
let data72 = data57.derived;
if(data72 && typeof data72 == "object" && !Array.isArray(data72)){
for(const key29 in data72){
const _errs173 = errors;
if(typeof key29 === "string"){
if(!pattern2.test(key29)){
const err138 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key29};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
var valid48 = _errs173 === errors;
if(!valid48){
const err139 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames",keyword:"propertyNames",params:{propertyName: key29},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
}
for(const key30 in data72){
let data73 = data72[key30];
if(data73 && typeof data73 == "object" && !Array.isArray(data73)){
if(data73.type === undefined){
const err140 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
if(data73.value === undefined){
const err141 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "value"},message:"must have required property '"+"value"+"'"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
for(const key31 in data73){
if(!((((key31 === "type") || (key31 === "value")) || (key31 === "each")) || (key31 === "doc"))){
const err142 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key31},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
}
if(data73.type !== undefined){
if(typeof data73.type !== "string"){
const err143 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
if(data73.value !== undefined){
let data75 = data73.value;
if(((typeof data75 !== "string") && (!(typeof data75 == "number"))) && (typeof data75 !== "boolean")){
const err144 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/value",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/value/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.derived.additionalProperties.properties.value.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
}
if(data73.each !== undefined){
let data76 = data73.each;
if(typeof data76 === "string"){
if(!pattern2.test(data76)){
const err145 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/each/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
else {
const err146 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/each/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
}
if(data73.doc !== undefined){
if(typeof data73.doc !== "string"){
const err147 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
}
}
else {
const err148 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
}
else {
const err149 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
}
if(data57.checks !== undefined){
let data78 = data57.checks;
if(Array.isArray(data78)){
const len8 = data78.length;
for(let i11=0; i11<len8; i11++){
let data79 = data78[i11];
if(data79 && typeof data79 == "object" && !Array.isArray(data79)){
if(data79.that === undefined){
const err150 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
if(data79.message === undefined){
const err151 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
for(const key32 in data79){
if(!((key32 === "that") || (key32 === "message"))){
const err152 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key32},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
}
if(data79.that !== undefined){
let data80 = data79.that;
if(((typeof data80 !== "string") && (!(typeof data80 == "number"))) && (typeof data80 !== "boolean")){
const err153 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11+"/that",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/properties/that/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.checks.items.properties.that.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
}
}
if(data79.message !== undefined){
if(typeof data79.message !== "string"){
const err154 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11+"/message",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
}
}
else {
const err155 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
}
}
else {
const err156 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
}
if(data57.public !== undefined){
if(typeof data57.public !== "boolean"){
const err157 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/kinds/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
}
}
else {
const err158 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
}
}
else {
const err159 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
}
if(data.relations !== undefined){
let data83 = data.relations;
if(data83 && typeof data83 == "object" && !Array.isArray(data83)){
for(const key33 in data83){
const _errs199 = errors;
if(typeof key33 === "string"){
if(!pattern2.test(key33)){
const err160 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key33};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
}
var valid54 = _errs199 === errors;
if(!valid54){
const err161 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames",keyword:"propertyNames",params:{propertyName: key33},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
for(const key34 in data83){
let data84 = data83[key34];
if(data84 && typeof data84 == "object" && !Array.isArray(data84)){
if(data84.from === undefined){
const err162 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
if(data84.to === undefined){
const err163 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
for(const key35 in data84){
if(!((((key35 === "from") || (key35 === "to")) || (key35 === "inverse")) || (key35 === "doc"))){
const err164 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key35},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
if(data84.from !== undefined){
let data85 = data84.from;
if(typeof data85 === "string"){
if(!pattern2.test(data85)){
const err165 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",schemaPath:"#/properties/relations/additionalProperties/properties/from/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
else {
const err166 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",schemaPath:"#/properties/relations/additionalProperties/properties/from/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
if(data84.to !== undefined){
let data86 = data84.to;
if(typeof data86 === "string"){
if(!pattern2.test(data86)){
const err167 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",schemaPath:"#/properties/relations/additionalProperties/properties/to/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
}
else {
const err168 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",schemaPath:"#/properties/relations/additionalProperties/properties/to/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
}
if(data84.inverse !== undefined){
let data87 = data84.inverse;
if(typeof data87 === "string"){
if(!pattern2.test(data87)){
const err169 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",schemaPath:"#/properties/relations/additionalProperties/properties/inverse/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
}
else {
const err170 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",schemaPath:"#/properties/relations/additionalProperties/properties/inverse/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
if(data84.doc !== undefined){
if(typeof data84.doc !== "string"){
const err171 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/relations/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
}
}
else {
const err172 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
}
}
else {
const err173 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
}
if(data.signals !== undefined){
let data89 = data.signals;
if(data89 && typeof data89 == "object" && !Array.isArray(data89)){
for(const key36 in data89){
const _errs214 = errors;
if(typeof key36 === "string"){
if(!pattern23.test(key36)){
const err174 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\"",propertyName:key36};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
}
var valid57 = _errs214 === errors;
if(!valid57){
const err175 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames",keyword:"propertyNames",params:{propertyName: key36},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
for(const key37 in data89){
let data90 = data89[key37];
if(data90 && typeof data90 == "object" && !Array.isArray(data90)){
for(const key38 in data90){
if(!(((key38 === "params") || (key38 === "doc")) || (key38 === "returns"))){
const err176 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key38},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
}
if(data90.params !== undefined){
let data91 = data90.params;
if(data91 && typeof data91 == "object" && !Array.isArray(data91)){
for(const key39 in data91){
const _errs221 = errors;
if(typeof key39 === "string"){
if(!pattern2.test(key39)){
const err177 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/signals/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key39};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
}
var valid60 = _errs221 === errors;
if(!valid60){
const err178 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/signals/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key39},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
for(const key40 in data91){
if(typeof data91[key40] !== "string"){
const err179 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key40.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/properties/params/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
}
}
else {
const err180 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/signals/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
}
if(data90.doc !== undefined){
if(typeof data90.doc !== "string"){
const err181 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/signals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
}
if(data90.returns !== undefined){
let data94 = data90.returns;
if(data94 && typeof data94 == "object" && !Array.isArray(data94)){
for(const key41 in data94){
const _errs229 = errors;
if(typeof key41 === "string"){
if(!pattern2.test(key41)){
const err182 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/signals/additionalProperties/properties/returns/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key41};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
}
var valid62 = _errs229 === errors;
if(!valid62){
const err183 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/signals/additionalProperties/properties/returns/propertyNames",keyword:"propertyNames",params:{propertyName: key41},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
}
for(const key42 in data94){
if(typeof data94[key42] !== "string"){
const err184 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns/" + key42.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/properties/returns/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
}
}
else {
const err185 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/signals/additionalProperties/properties/returns/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
}
}
else {
const err186 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
}
}
else {
const err187 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
}
if(data.reactions !== undefined){
let data96 = data.reactions;
if(Array.isArray(data96)){
const len9 = data96.length;
for(let i12=0; i12<len9; i12++){
let data97 = data96[i12];
if(data97 && typeof data97 == "object" && !Array.isArray(data97)){
if(data97.on === undefined){
const err188 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "on"},message:"must have required property '"+"on"+"'"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
if(data97.do === undefined){
const err189 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
for(const key43 in data97){
if(!((((key43 === "on") || (key43 === "when")) || (key43 === "do")) || (key43 === "doc"))){
const err190 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key43},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
}
if(data97.on !== undefined){
let data98 = data97.on;
if(typeof data98 === "string"){
if(!pattern23.test(data98)){
const err191 = {instancePath:instancePath+"/reactions/" + i12+"/on",schemaPath:"#/properties/reactions/items/properties/on/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\""};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
}
else {
const err192 = {instancePath:instancePath+"/reactions/" + i12+"/on",schemaPath:"#/properties/reactions/items/properties/on/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
}
if(data97.when !== undefined){
let data99 = data97.when;
if(((typeof data99 !== "string") && (!(typeof data99 == "number"))) && (typeof data99 !== "boolean")){
const err193 = {instancePath:instancePath+"/reactions/" + i12+"/when",schemaPath:"#/properties/reactions/items/properties/when/type",keyword:"type",params:{type: schema11.properties.reactions.items.properties.when.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
if(data97.do !== undefined){
let data100 = data97.do;
if(Array.isArray(data100)){
const len10 = data100.length;
for(let i13=0; i13<len10; i13++){
if(!(validate11(data100[i13], {instancePath:instancePath+"/reactions/" + i12+"/do/" + i13,parentData:data100,parentDataProperty:i13,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err194 = {instancePath:instancePath+"/reactions/" + i12+"/do",schemaPath:"#/properties/reactions/items/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
}
if(data97.doc !== undefined){
if(typeof data97.doc !== "string"){
const err195 = {instancePath:instancePath+"/reactions/" + i12+"/doc",schemaPath:"#/properties/reactions/items/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
}
}
else {
const err196 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
}
}
else {
const err197 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err197];
}
else {
vErrors.push(err197);
}
errors++;
}
}
if(data.procedures !== undefined){
let data103 = data.procedures;
if(data103 && typeof data103 == "object" && !Array.isArray(data103)){
for(const key44 in data103){
const _errs249 = errors;
if(typeof key44 === "string"){
if(!pattern2.test(key44)){
const err198 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key44};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
}
var valid69 = _errs249 === errors;
if(!valid69){
const err199 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames",keyword:"propertyNames",params:{propertyName: key44},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
}
for(const key45 in data103){
let data104 = data103[key45];
if(data104 && typeof data104 == "object" && !Array.isArray(data104)){
if(data104.do === undefined){
const err200 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
for(const key46 in data104){
if(!((((key46 === "params") || (key46 === "returns")) || (key46 === "do")) || (key46 === "doc"))){
const err201 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key46},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
}
}
if(data104.params !== undefined){
let data105 = data104.params;
if(data105 && typeof data105 == "object" && !Array.isArray(data105)){
for(const key47 in data105){
const _errs256 = errors;
if(typeof key47 === "string"){
if(!pattern2.test(key47)){
const err202 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/procedures/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key47};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
}
var valid72 = _errs256 === errors;
if(!valid72){
const err203 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/procedures/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key47},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
}
for(const key48 in data105){
if(typeof data105[key48] !== "string"){
const err204 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key48.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/properties/params/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
}
else {
const err205 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/procedures/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
}
}
if(data104.returns !== undefined){
let data107 = data104.returns;
if(data107 && typeof data107 == "object" && !Array.isArray(data107)){
for(const key49 in data107){
const _errs262 = errors;
if(typeof key49 === "string"){
if(!pattern2.test(key49)){
const err206 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/procedures/additionalProperties/properties/returns/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key49};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
var valid74 = _errs262 === errors;
if(!valid74){
const err207 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/procedures/additionalProperties/properties/returns/propertyNames",keyword:"propertyNames",params:{propertyName: key49},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
}
for(const key50 in data107){
if(typeof data107[key50] !== "string"){
const err208 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns/" + key50.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/properties/returns/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
}
}
else {
const err209 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/procedures/additionalProperties/properties/returns/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err209];
}
else {
vErrors.push(err209);
}
errors++;
}
}
if(data104.do !== undefined){
let data109 = data104.do;
if(Array.isArray(data109)){
const len11 = data109.length;
for(let i14=0; i14<len11; i14++){
if(!(validate11(data109[i14], {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/do/" + i14,parentData:data109,parentDataProperty:i14,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err210 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/do",schemaPath:"#/properties/procedures/additionalProperties/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
}
if(data104.doc !== undefined){
if(typeof data104.doc !== "string"){
const err211 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/procedures/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err211];
}
else {
vErrors.push(err211);
}
errors++;
}
}
}
else {
const err212 = {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
}
}
else {
const err213 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err213];
}
else {
vErrors.push(err213);
}
errors++;
}
}
if(data.intents !== undefined){
let data112 = data.intents;
if(data112 && typeof data112 == "object" && !Array.isArray(data112)){
for(const key51 in data112){
const _errs273 = errors;
if(typeof key51 === "string"){
if(!pattern2.test(key51)){
const err214 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key51};
if(vErrors === null){
vErrors = [err214];
}
else {
vErrors.push(err214);
}
errors++;
}
}
var valid78 = _errs273 === errors;
if(!valid78){
const err215 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames",keyword:"propertyNames",params:{propertyName: key51},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err215];
}
else {
vErrors.push(err215);
}
errors++;
}
}
for(const key52 in data112){
let data113 = data112[key52];
if(data113 && typeof data113 == "object" && !Array.isArray(data113)){
if(data113.effects === undefined){
const err216 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "effects"},message:"must have required property '"+"effects"+"'"};
if(vErrors === null){
vErrors = [err216];
}
else {
vErrors.push(err216);
}
errors++;
}
if(data113.actor === undefined){
const err217 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "actor"},message:"must have required property '"+"actor"+"'"};
if(vErrors === null){
vErrors = [err217];
}
else {
vErrors.push(err217);
}
errors++;
}
for(const key53 in data113){
if(!((((((key53 === "doc") || (key53 === "params")) || (key53 === "gate")) || (key53 === "effects")) || (key53 === "actor")) || (key53 === "returns"))){
const err218 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key53},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err218];
}
else {
vErrors.push(err218);
}
errors++;
}
}
if(data113.doc !== undefined){
if(typeof data113.doc !== "string"){
const err219 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/intents/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err219];
}
else {
vErrors.push(err219);
}
errors++;
}
}
if(data113.params !== undefined){
let data115 = data113.params;
if(data115 && typeof data115 == "object" && !Array.isArray(data115)){
for(const key54 in data115){
const _errs282 = errors;
if(typeof key54 === "string"){
if(!pattern2.test(key54)){
const err220 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key54};
if(vErrors === null){
vErrors = [err220];
}
else {
vErrors.push(err220);
}
errors++;
}
}
var valid81 = _errs282 === errors;
if(!valid81){
const err221 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key54},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err221];
}
else {
vErrors.push(err221);
}
errors++;
}
}
for(const key55 in data115){
let data116 = data115[key55];
const _errs285 = errors;
let valid83 = false;
const _errs286 = errors;
if(typeof data116 !== "string"){
const err222 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err222];
}
else {
vErrors.push(err222);
}
errors++;
}
var _valid0 = _errs286 === errors;
valid83 = valid83 || _valid0;
if(!valid83){
const _errs288 = errors;
if(data116 && typeof data116 == "object" && !Array.isArray(data116)){
if(data116.type === undefined){
const err223 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err223];
}
else {
vErrors.push(err223);
}
errors++;
}
for(const key56 in data116){
if(!((((key56 === "type") || (key56 === "in")) || (key56 === "range")) || (key56 === "contact"))){
const err224 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key56},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err224];
}
else {
vErrors.push(err224);
}
errors++;
}
}
if(data116.type !== undefined){
if(typeof data116.type !== "string"){
const err225 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err225];
}
else {
vErrors.push(err225);
}
errors++;
}
}
if(data116.in !== undefined){
let data118 = data116.in;
if(((typeof data118 !== "string") && (!(typeof data118 == "number"))) && (typeof data118 !== "boolean")){
const err226 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/in",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/in/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.in.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err226];
}
else {
vErrors.push(err226);
}
errors++;
}
}
if(data116.range !== undefined){
let data119 = data116.range;
if(data119 && typeof data119 == "object" && !Array.isArray(data119)){
if(data119.min === undefined){
const err227 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "min"},message:"must have required property '"+"min"+"'"};
if(vErrors === null){
vErrors = [err227];
}
else {
vErrors.push(err227);
}
errors++;
}
if(data119.max === undefined){
const err228 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "max"},message:"must have required property '"+"max"+"'"};
if(vErrors === null){
vErrors = [err228];
}
else {
vErrors.push(err228);
}
errors++;
}
for(const key57 in data119){
if(!(((key57 === "min") || (key57 === "max")) || (key57 === "step"))){
const err229 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key57},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err229];
}
else {
vErrors.push(err229);
}
errors++;
}
}
if(data119.min !== undefined){
let data120 = data119.min;
if(((typeof data120 !== "string") && (!(typeof data120 == "number"))) && (typeof data120 !== "boolean")){
const err230 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/min",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/properties/min/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.range.properties.min.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err230];
}
else {
vErrors.push(err230);
}
errors++;
}
}
if(data119.max !== undefined){
let data121 = data119.max;
if(((typeof data121 !== "string") && (!(typeof data121 == "number"))) && (typeof data121 !== "boolean")){
const err231 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/max",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/properties/max/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.range.properties.max.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err231];
}
else {
vErrors.push(err231);
}
errors++;
}
}
if(data119.step !== undefined){
let data122 = data119.step;
if(((typeof data122 !== "string") && (!(typeof data122 == "number"))) && (typeof data122 !== "boolean")){
const err232 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/step",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/properties/step/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.range.properties.step.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err232];
}
else {
vErrors.push(err232);
}
errors++;
}
}
}
else {
const err233 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err233];
}
else {
vErrors.push(err233);
}
errors++;
}
}
if(data116.contact !== undefined){
let data123 = data116.contact;
if(typeof data123 === "string"){
if(!pattern2.test(data123)){
const err234 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/contact",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/contact/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err234];
}
else {
vErrors.push(err234);
}
errors++;
}
}
else {
const err235 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/contact",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/contact/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err235];
}
else {
vErrors.push(err235);
}
errors++;
}
}
}
else {
const err236 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err236];
}
else {
vErrors.push(err236);
}
errors++;
}
var _valid0 = _errs288 === errors;
valid83 = valid83 || _valid0;
}
if(!valid83){
const err237 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err237];
}
else {
vErrors.push(err237);
}
errors++;
}
else {
errors = _errs285;
if(vErrors !== null){
if(_errs285){
vErrors.length = _errs285;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err238 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err238];
}
else {
vErrors.push(err238);
}
errors++;
}
}
if(data113.gate !== undefined){
let data124 = data113.gate;
const _errs307 = errors;
let valid86 = false;
const _errs308 = errors;
if(((typeof data124 !== "string") && (!(typeof data124 == "number"))) && (typeof data124 !== "boolean")){
const err239 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/0/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.gate.anyOf[0].type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err239];
}
else {
vErrors.push(err239);
}
errors++;
}
var _valid1 = _errs308 === errors;
valid86 = valid86 || _valid1;
if(!valid86){
const _errs310 = errors;
if(Array.isArray(data124)){
const len12 = data124.length;
for(let i15=0; i15<len12; i15++){
let data125 = data124[i15];
if(((typeof data125 !== "string") && (!(typeof data125 == "number"))) && (typeof data125 !== "boolean")){
const err240 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate/" + i15,schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/1/items/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.gate.anyOf[1].items.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err240];
}
else {
vErrors.push(err240);
}
errors++;
}
}
}
else {
const err241 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/1/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err241];
}
else {
vErrors.push(err241);
}
errors++;
}
var _valid1 = _errs310 === errors;
valid86 = valid86 || _valid1;
}
if(!valid86){
const err242 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err242];
}
else {
vErrors.push(err242);
}
errors++;
}
else {
errors = _errs307;
if(vErrors !== null){
if(_errs307){
vErrors.length = _errs307;
}
else {
vErrors = null;
}
}
}
}
if(data113.effects !== undefined){
let data126 = data113.effects;
if(Array.isArray(data126)){
const len13 = data126.length;
for(let i16=0; i16<len13; i16++){
if(!(validate11(data126[i16], {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects/" + i16,parentData:data126,parentDataProperty:i16,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err243 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects",schemaPath:"#/properties/intents/additionalProperties/properties/effects/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err243];
}
else {
vErrors.push(err243);
}
errors++;
}
}
if(data113.actor !== undefined){
let data128 = data113.actor;
if(typeof data128 === "string"){
if(!pattern2.test(data128)){
const err244 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/actor",schemaPath:"#/properties/intents/additionalProperties/properties/actor/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err244];
}
else {
vErrors.push(err244);
}
errors++;
}
}
else {
const err245 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/actor",schemaPath:"#/properties/intents/additionalProperties/properties/actor/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err245];
}
else {
vErrors.push(err245);
}
errors++;
}
}
if(data113.returns !== undefined){
let data129 = data113.returns;
if(data129 && typeof data129 == "object" && !Array.isArray(data129)){
for(const key58 in data129){
const _errs321 = errors;
if(typeof key58 === "string"){
if(!pattern2.test(key58)){
const err246 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/intents/additionalProperties/properties/returns/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key58};
if(vErrors === null){
vErrors = [err246];
}
else {
vErrors.push(err246);
}
errors++;
}
}
var valid91 = _errs321 === errors;
if(!valid91){
const err247 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/intents/additionalProperties/properties/returns/propertyNames",keyword:"propertyNames",params:{propertyName: key58},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err247];
}
else {
vErrors.push(err247);
}
errors++;
}
}
for(const key59 in data129){
if(typeof data129[key59] !== "string"){
const err248 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns/" + key59.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/returns/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err248];
}
else {
vErrors.push(err248);
}
errors++;
}
}
}
else {
const err249 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/intents/additionalProperties/properties/returns/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err249];
}
else {
vErrors.push(err249);
}
errors++;
}
}
}
else {
const err250 = {instancePath:instancePath+"/intents/" + key52.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err250];
}
else {
vErrors.push(err250);
}
errors++;
}
}
}
else {
const err251 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err251];
}
else {
vErrors.push(err251);
}
errors++;
}
}
if(data.menus !== undefined){
let data131 = data.menus;
if(data131 && typeof data131 == "object" && !Array.isArray(data131)){
for(const key60 in data131){
const _errs327 = errors;
if(typeof key60 === "string"){
if(!pattern2.test(key60)){
const err252 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key60};
if(vErrors === null){
vErrors = [err252];
}
else {
vErrors.push(err252);
}
errors++;
}
}
var valid93 = _errs327 === errors;
if(!valid93){
const err253 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames",keyword:"propertyNames",params:{propertyName: key60},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err253];
}
else {
vErrors.push(err253);
}
errors++;
}
}
for(const key61 in data131){
let data132 = data131[key61];
if(Array.isArray(data132)){
const len14 = data132.length;
for(let i17=0; i17<len14; i17++){
let data133 = data132[i17];
if(typeof data133 === "string"){
if(!pattern2.test(data133)){
const err254 = {instancePath:instancePath+"/menus/" + key61.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i17,schemaPath:"#/properties/menus/additionalProperties/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err254];
}
else {
vErrors.push(err254);
}
errors++;
}
}
else {
const err255 = {instancePath:instancePath+"/menus/" + key61.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i17,schemaPath:"#/properties/menus/additionalProperties/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err255];
}
else {
vErrors.push(err255);
}
errors++;
}
}
let i18 = data132.length;
let j3;
if(i18 > 1){
const indices3 = {};
for(;i18--;){
let item3 = data132[i18];
if(typeof item3 !== "string"){
continue;
}
if(typeof indices3[item3] == "number"){
j3 = indices3[item3];
const err256 = {instancePath:instancePath+"/menus/" + key61.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i18, j: j3},message:"must NOT have duplicate items (items ## "+j3+" and "+i18+" are identical)"};
if(vErrors === null){
vErrors = [err256];
}
else {
vErrors.push(err256);
}
errors++;
break;
}
indices3[item3] = i18;
}
}
}
else {
const err257 = {instancePath:instancePath+"/menus/" + key61.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err257];
}
else {
vErrors.push(err257);
}
errors++;
}
}
}
else {
const err258 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err258];
}
else {
vErrors.push(err258);
}
errors++;
}
}
if(data.flow !== undefined){
let data134 = data.flow;
if(Array.isArray(data134)){
const len15 = data134.length;
for(let i19=0; i19<len15; i19++){
if(!(validate11(data134[i19], {instancePath:instancePath+"/flow/" + i19,parentData:data134,parentDataProperty:i19,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err259 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err259];
}
else {
vErrors.push(err259);
}
errors++;
}
}
if(data.reports !== undefined){
let data136 = data.reports;
if(data136 && typeof data136 == "object" && !Array.isArray(data136)){
for(const key62 in data136){
const _errs338 = errors;
if(typeof key62 === "string"){
if(!pattern2.test(key62)){
const err260 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key62};
if(vErrors === null){
vErrors = [err260];
}
else {
vErrors.push(err260);
}
errors++;
}
}
var valid100 = _errs338 === errors;
if(!valid100){
const err261 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/propertyNames",keyword:"propertyNames",params:{propertyName: key62},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err261];
}
else {
vErrors.push(err261);
}
errors++;
}
}
for(const key63 in data136){
let data137 = data136[key63];
if(data137 && typeof data137 == "object" && !Array.isArray(data137)){
if(data137.fields === undefined){
const err262 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/required",keyword:"required",params:{missingProperty: "fields"},message:"must have required property '"+"fields"+"'"};
if(vErrors === null){
vErrors = [err262];
}
else {
vErrors.push(err262);
}
errors++;
}
for(const key64 in data137){
if(!(((key64 === "fields") || (key64 === "subject")) || (key64 === "recall"))){
const err263 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key64},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err263];
}
else {
vErrors.push(err263);
}
errors++;
}
}
if(data137.fields !== undefined){
let data138 = data137.fields;
if(data138 && typeof data138 == "object" && !Array.isArray(data138)){
for(const key65 in data138){
const _errs345 = errors;
if(typeof key65 === "string"){
if(!pattern2.test(key65)){
const err264 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/reports/additionalProperties/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key65};
if(vErrors === null){
vErrors = [err264];
}
else {
vErrors.push(err264);
}
errors++;
}
}
var valid103 = _errs345 === errors;
if(!valid103){
const err265 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/reports/additionalProperties/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key65},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err265];
}
else {
vErrors.push(err265);
}
errors++;
}
}
for(const key66 in data138){
if(typeof data138[key66] !== "string"){
const err266 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key66.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/properties/fields/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err266];
}
else {
vErrors.push(err266);
}
errors++;
}
}
}
else {
const err267 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/reports/additionalProperties/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err267];
}
else {
vErrors.push(err267);
}
errors++;
}
}
if(data137.subject !== undefined){
let data140 = data137.subject;
if(typeof data140 === "string"){
if(!pattern2.test(data140)){
const err268 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/subject",schemaPath:"#/properties/reports/additionalProperties/properties/subject/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err268];
}
else {
vErrors.push(err268);
}
errors++;
}
}
else {
const err269 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/subject",schemaPath:"#/properties/reports/additionalProperties/properties/subject/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err269];
}
else {
vErrors.push(err269);
}
errors++;
}
}
if(data137.recall !== undefined){
if(false !== data137.recall){
const err270 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1")+"/recall",schemaPath:"#/properties/reports/additionalProperties/properties/recall/const",keyword:"const",params:{allowedValue: false},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err270];
}
else {
vErrors.push(err270);
}
errors++;
}
}
}
else {
const err271 = {instancePath:instancePath+"/reports/" + key63.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err271];
}
else {
vErrors.push(err271);
}
errors++;
}
}
}
else {
const err272 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err272];
}
else {
vErrors.push(err272);
}
errors++;
}
}
}
else {
const err273 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err273];
}
else {
vErrors.push(err273);
}
errors++;
}
validate10.errors = vErrors;
return errors === 0;
}

export const extension = validate16;
const schema13 = {"type":"object","additionalProperties":false,"required":["format","extension","extends"],"properties":{"format":{"const":4},"extension":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"extends":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"uses":{"type":["object","array"]},"seats":{"type":["object","array"]},"enums":{"type":["object","array"]},"tables":{"type":["object","array"]},"space":{"type":["object","array"]},"globals":{"type":["object","array"]},"kinds":{"type":["object","array"]},"relations":{"type":["object","array"]},"signals":{"type":["object","array"]},"reactions":{"type":["object","array"]},"procedures":{"type":["object","array"]},"intents":{"type":["object","array"]},"menus":{"type":["object","array"]},"flow":{"type":["object","array"]},"reports":{"type":["object","array"]}}};

function validate16(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.extension === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "extension"},message:"must have required property '"+"extension"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.extends === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "extends"},message:"must have required property '"+"extends"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema13.properties, key0))){
const err3 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.extension !== undefined){
let data1 = data.extension;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err5 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data1.version === undefined){
const err6 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err8 = {instancePath:instancePath+"/extension/id",schemaPath:"#/properties/extension/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/extension/id",schemaPath:"#/properties/extension/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
const err10 = {instancePath:instancePath+"/extension/version",schemaPath:"#/properties/extension/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
else {
const err11 = {instancePath:instancePath+"/extension/version",schemaPath:"#/properties/extension/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err12 = {instancePath:instancePath+"/extension/title",schemaPath:"#/properties/extension/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
}
else {
const err13 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data.extends !== undefined){
let data5 = data.extends;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(data5.id === undefined){
const err14 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
if(data5.version === undefined){
const err15 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
for(const key2 in data5){
if(!((key2 === "id") || (key2 === "version"))){
const err16 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
if(data5.id !== undefined){
if(typeof data5.id !== "string"){
const err17 = {instancePath:instancePath+"/extends/id",schemaPath:"#/properties/extends/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data5.version !== undefined){
let data7 = data5.version;
if(typeof data7 === "string"){
if(!pattern1.test(data7)){
const err18 = {instancePath:instancePath+"/extends/version",schemaPath:"#/properties/extends/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
else {
const err19 = {instancePath:instancePath+"/extends/version",schemaPath:"#/properties/extends/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
}
else {
const err20 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
if(data.uses !== undefined){
let data8 = data.uses;
if(!data8 || typeof data8 != "object"){
const err21 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: schema13.properties.uses.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data.seats !== undefined){
let data9 = data.seats;
if(!data9 || typeof data9 != "object"){
const err22 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: schema13.properties.seats.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
if(data.enums !== undefined){
let data10 = data.enums;
if(!data10 || typeof data10 != "object"){
const err23 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/type",keyword:"type",params:{type: schema13.properties.enums.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
if(data.tables !== undefined){
let data11 = data.tables;
if(!data11 || typeof data11 != "object"){
const err24 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/type",keyword:"type",params:{type: schema13.properties.tables.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data.space !== undefined){
let data12 = data.space;
if(!data12 || typeof data12 != "object"){
const err25 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: schema13.properties.space.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data.globals !== undefined){
let data13 = data.globals;
if(!data13 || typeof data13 != "object"){
const err26 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: schema13.properties.globals.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.kinds !== undefined){
let data14 = data.kinds;
if(!data14 || typeof data14 != "object"){
const err27 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: schema13.properties.kinds.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
if(data.relations !== undefined){
let data15 = data.relations;
if(!data15 || typeof data15 != "object"){
const err28 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: schema13.properties.relations.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.signals !== undefined){
let data16 = data.signals;
if(!data16 || typeof data16 != "object"){
const err29 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: schema13.properties.signals.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
if(data.reactions !== undefined){
let data17 = data.reactions;
if(!data17 || typeof data17 != "object"){
const err30 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: schema13.properties.reactions.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
if(data.procedures !== undefined){
let data18 = data.procedures;
if(!data18 || typeof data18 != "object"){
const err31 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: schema13.properties.procedures.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
if(data.intents !== undefined){
let data19 = data.intents;
if(!data19 || typeof data19 != "object"){
const err32 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: schema13.properties.intents.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data.menus !== undefined){
let data20 = data.menus;
if(!data20 || typeof data20 != "object"){
const err33 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: schema13.properties.menus.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
if(data.flow !== undefined){
let data21 = data.flow;
if(!data21 || typeof data21 != "object"){
const err34 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: schema13.properties.flow.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data.reports !== undefined){
let data22 = data.reports;
if(!data22 || typeof data22 != "object"){
const err35 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/type",keyword:"type",params:{type: schema13.properties.reports.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
}
else {
const err36 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
validate16.errors = vErrors;
return errors === 0;
}

export const kit = validate17;
const schema14 = {"$defs":{"effect":{"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"n":{"type":["string","number","boolean"]},"d":{"type":["string","number","boolean"]}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"type":["string","number","boolean"]}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"type":["string","number","boolean"]},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"type":["string","number","boolean"]}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"type":["string","number","boolean"]},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"in":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"offer":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}},"default":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"subject":{"type":["string","number","boolean"]}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"type":["string","number","boolean"]},"report":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"key":{"type":["string","number","boolean"]}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]}},"type":"object","additionalProperties":false,"required":["format","kit","patterns"],"properties":{"format":{"const":4},"kit":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"patterns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"default":{}},"required":[]}},"emits":{"type":"object"}},"required":["params","emits"]}}}};

function validate17(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.kit === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "kit"},message:"must have required property '"+"kit"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.patterns === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "patterns"},message:"must have required property '"+"patterns"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
for(const key0 in data){
if(!(((key0 === "format") || (key0 === "kit")) || (key0 === "patterns"))){
const err3 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.kit !== undefined){
let data1 = data.kit;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err5 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data1.version === undefined){
const err6 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err8 = {instancePath:instancePath+"/kit/id",schemaPath:"#/properties/kit/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/kit/id",schemaPath:"#/properties/kit/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
const err10 = {instancePath:instancePath+"/kit/version",schemaPath:"#/properties/kit/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
else {
const err11 = {instancePath:instancePath+"/kit/version",schemaPath:"#/properties/kit/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err12 = {instancePath:instancePath+"/kit/title",schemaPath:"#/properties/kit/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
}
else {
const err13 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data.patterns !== undefined){
let data5 = data.patterns;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
for(const key2 in data5){
const _errs14 = errors;
if(typeof key2 === "string"){
if(!pattern2.test(key2)){
const err14 = {instancePath:instancePath+"/patterns",schemaPath:"#/properties/patterns/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key2};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
var valid2 = _errs14 === errors;
if(!valid2){
const err15 = {instancePath:instancePath+"/patterns",schemaPath:"#/properties/patterns/propertyNames",keyword:"propertyNames",params:{propertyName: key2},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
for(const key3 in data5){
let data6 = data5[key3];
if(data6 && typeof data6 == "object" && !Array.isArray(data6)){
if(data6.params === undefined){
const err16 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/required",keyword:"required",params:{missingProperty: "params"},message:"must have required property '"+"params"+"'"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
if(data6.emits === undefined){
const err17 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/required",keyword:"required",params:{missingProperty: "emits"},message:"must have required property '"+"emits"+"'"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
for(const key4 in data6){
if(!(((key4 === "doc") || (key4 === "params")) || (key4 === "emits"))){
const err18 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data6.doc !== undefined){
if(typeof data6.doc !== "string"){
const err19 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/patterns/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
if(data6.params !== undefined){
let data8 = data6.params;
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
for(const key5 in data8){
const _errs23 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err20 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/patterns/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
var valid5 = _errs23 === errors;
if(!valid5){
const err21 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/patterns/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
for(const key6 in data8){
let data9 = data8[key6];
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
for(const key7 in data9){
if(!((key7 === "doc") || (key7 === "default"))){
const err22 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/properties/params/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
if(data9.doc !== undefined){
if(typeof data9.doc !== "string"){
const err23 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key6.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/patterns/additionalProperties/properties/params/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
}
else {
const err24 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/properties/params/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
}
else {
const err25 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/patterns/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data6.emits !== undefined){
let data11 = data6.emits;
if(!(data11 && typeof data11 == "object" && !Array.isArray(data11))){
const err26 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/emits",schemaPath:"#/properties/patterns/additionalProperties/properties/emits/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
}
else {
const err27 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
}
else {
const err28 = {instancePath:instancePath+"/patterns",schemaPath:"#/properties/patterns/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
}
else {
const err29 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
validate17.errors = vErrors;
return errors === 0;
}

export const behaviorSet = validate18;
const schema15 = {"type":"object","additionalProperties":false,"required":["format","behaviorSet","ruleset","behaviors"],"properties":{"format":{"const":4},"behaviorSet":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string"},"uniqueItems":true},"behaviors":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"scores":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"chooseParam":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"goals":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"name":{"type":"string"},"when":{"type":["string","number","boolean"]},"scale":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"number"}}},"required":["name","when","scale"]}}},"required":[]}}}};

function validate18(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.behaviorSet === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "behaviorSet"},message:"must have required property '"+"behaviorSet"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.ruleset === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.behaviors === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "behaviors"},message:"must have required property '"+"behaviors"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
for(const key0 in data){
if(!(((((key0 === "format") || (key0 === "behaviorSet")) || (key0 === "ruleset")) || (key0 === "extensions")) || (key0 === "behaviors"))){
const err4 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err5 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.behaviorSet !== undefined){
let data1 = data.behaviorSet;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err6 = {instancePath:instancePath+"/behaviorSet",schemaPath:"#/properties/behaviorSet/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/behaviorSet",schemaPath:"#/properties/behaviorSet/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err8 = {instancePath:instancePath+"/behaviorSet/id",schemaPath:"#/properties/behaviorSet/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/behaviorSet/id",schemaPath:"#/properties/behaviorSet/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err10 = {instancePath:instancePath+"/behaviorSet/title",schemaPath:"#/properties/behaviorSet/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
}
else {
const err11 = {instancePath:instancePath+"/behaviorSet",schemaPath:"#/properties/behaviorSet/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
if(data4.version === undefined){
const err13 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
const err14 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
const err15 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
const err16 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
else {
const err17 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
}
else {
const err18 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data.extensions !== undefined){
let data7 = data.extensions;
if(Array.isArray(data7)){
const len0 = data7.length;
for(let i0=0; i0<len0; i0++){
if(typeof data7[i0] !== "string"){
const err19 = {instancePath:instancePath+"/extensions/" + i0,schemaPath:"#/properties/extensions/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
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
const err20 = {instancePath:instancePath+"/extensions",schemaPath:"#/properties/extensions/uniqueItems",keyword:"uniqueItems",params:{i: i1, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
break;
}
indices0[item0] = i1;
}
}
}
else {
const err21 = {instancePath:instancePath+"/extensions",schemaPath:"#/properties/extensions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data.behaviors !== undefined){
let data9 = data.behaviors;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
for(const key3 in data9){
const _errs23 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err22 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
var valid6 = _errs23 === errors;
if(!valid6){
const err23 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
for(const key4 in data9){
let data10 = data9[key4];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
for(const key5 in data10){
if(!((((key5 === "doc") || (key5 === "scores")) || (key5 === "chooseParam")) || (key5 === "goals"))){
const err24 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data10.doc !== undefined){
if(typeof data10.doc !== "string"){
const err25 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/behaviors/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data10.scores !== undefined){
let data12 = data10.scores;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
for(const key6 in data12){
const _errs32 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
const err26 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
var valid9 = _errs32 === errors;
if(!valid9){
const err27 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
for(const key7 in data12){
let data13 = data12[key7];
if(((typeof data13 !== "string") && (!(typeof data13 == "number"))) && (typeof data13 !== "boolean")){
const err28 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/additionalProperties/type",keyword:"type",params:{type: schema15.properties.behaviors.additionalProperties.properties.scores.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
}
else {
const err29 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
if(data10.chooseParam !== undefined){
let data14 = data10.chooseParam;
if(data14 && typeof data14 == "object" && !Array.isArray(data14)){
for(const key8 in data14){
const _errs38 = errors;
if(typeof key8 === "string"){
if(!pattern2.test(key8)){
const err30 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key8};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
var valid11 = _errs38 === errors;
if(!valid11){
const err31 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames",keyword:"propertyNames",params:{propertyName: key8},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
for(const key9 in data14){
let data15 = data14[key9];
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
for(const key10 in data15){
const _errs42 = errors;
if(typeof key10 === "string"){
if(!pattern2.test(key10)){
const err32 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key10};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
var valid13 = _errs42 === errors;
if(!valid13){
const err33 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/propertyNames",keyword:"propertyNames",params:{propertyName: key10},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
for(const key11 in data15){
let data16 = data15[key11];
if(((typeof data16 !== "string") && (!(typeof data16 == "number"))) && (typeof data16 !== "boolean")){
const err34 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + key11.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/additionalProperties/type",keyword:"type",params:{type: schema15.properties.behaviors.additionalProperties.properties.chooseParam.additionalProperties.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
}
else {
const err35 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
}
else {
const err36 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
if(data10.goals !== undefined){
let data17 = data10.goals;
if(Array.isArray(data17)){
const len1 = data17.length;
for(let i2=0; i2<len1; i2++){
let data18 = data17[i2];
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
if(data18.name === undefined){
const err37 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "name"},message:"must have required property '"+"name"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
if(data18.when === undefined){
const err38 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "when"},message:"must have required property '"+"when"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
if(data18.scale === undefined){
const err39 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "scale"},message:"must have required property '"+"scale"+"'"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
for(const key12 in data18){
if(!(((key12 === "name") || (key12 === "when")) || (key12 === "scale"))){
const err40 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data18.name !== undefined){
if(typeof data18.name !== "string"){
const err41 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/name",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data18.when !== undefined){
let data20 = data18.when;
if(((typeof data20 !== "string") && (!(typeof data20 == "number"))) && (typeof data20 !== "boolean")){
const err42 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/when",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/when/type",keyword:"type",params:{type: schema15.properties.behaviors.additionalProperties.properties.goals.items.properties.when.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data18.scale !== undefined){
let data21 = data18.scale;
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
for(const key13 in data21){
const _errs57 = errors;
if(typeof key13 === "string"){
if(!pattern2.test(key13)){
const err43 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key13};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
var valid18 = _errs57 === errors;
if(!valid18){
const err44 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames",keyword:"propertyNames",params:{propertyName: key13},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
for(const key14 in data21){
if(!(typeof data21[key14] == "number")){
const err45 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/additionalProperties/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
}
else {
const err46 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
}
else {
const err47 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
}
else {
const err48 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
else {
const err49 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
}
else {
const err50 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
}
else {
const err51 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
validate18.errors = vErrors;
return errors === 0;
}

export const map = validate19;
const schema16 = {"type":"object","additionalProperties":false,"required":["format","map","ruleset"],"properties":{"format":{"const":4},"map":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"legend":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^.$"},"additionalProperties":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"}}},"rows":{"type":"array","minItems":1,"items":{"anyOf":[{"type":"string","minLength":1},{"type":"array","minItems":1,"items":{"type":"string","minLength":1}}]}},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":3}}}},"places":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":3},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":3}},"required":["at"]}},"levels":{"type":"integer","minimum":1}}};
const pattern87 = new RegExp("^.$", "u");

function validate19(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.map === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "map"},message:"must have required property '"+"map"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.ruleset === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema16.properties, key0))){
const err3 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.map !== undefined){
let data1 = data.map;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err5 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
const err6 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err7 = {instancePath:instancePath+"/map/id",schemaPath:"#/properties/map/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
else {
const err8 = {instancePath:instancePath+"/map/id",schemaPath:"#/properties/map/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err9 = {instancePath:instancePath+"/map/title",schemaPath:"#/properties/map/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
}
else {
const err10 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
const err11 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
if(data4.version === undefined){
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
const err13 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
const err14 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
const err15 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
else {
const err16 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
}
else {
const err17 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data.width !== undefined){
let data7 = data.width;
if(!((typeof data7 == "number") && (!(data7 % 1) && !isNaN(data7)))){
const err18 = {instancePath:instancePath+"/width",schemaPath:"#/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
if(typeof data7 == "number"){
if(data7 < 1 || isNaN(data7)){
const err19 = {instancePath:instancePath+"/width",schemaPath:"#/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
}
if(data.height !== undefined){
let data8 = data.height;
if(!((typeof data8 == "number") && (!(data8 % 1) && !isNaN(data8)))){
const err20 = {instancePath:instancePath+"/height",schemaPath:"#/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
if(typeof data8 == "number"){
if(data8 < 1 || isNaN(data8)){
const err21 = {instancePath:instancePath+"/height",schemaPath:"#/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
}
if(data.legend !== undefined){
let data9 = data.legend;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
if(Object.keys(data9).length < 1){
const err22 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
for(const key3 in data9){
const _errs23 = errors;
if(typeof key3 === "string"){
if(!pattern87.test(key3)){
const err23 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/propertyNames/pattern",keyword:"pattern",params:{pattern: "^.$"},message:"must match pattern \""+"^.$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
var valid3 = _errs23 === errors;
if(!valid3){
const err24 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
for(const key4 in data9){
let data10 = data9[key4];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
for(const key5 in data10){
const _errs27 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err25 = {instancePath:instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/legend/additionalProperties/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
var valid5 = _errs27 === errors;
if(!valid5){
const err26 = {instancePath:instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/legend/additionalProperties/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
}
else {
const err27 = {instancePath:instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/legend/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
}
else {
const err28 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.rows !== undefined){
let data11 = data.rows;
if(Array.isArray(data11)){
if(data11.length < 1){
const err29 = {instancePath:instancePath+"/rows",schemaPath:"#/properties/rows/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
const len0 = data11.length;
for(let i0=0; i0<len0; i0++){
let data12 = data11[i0];
const _errs31 = errors;
let valid8 = false;
const _errs32 = errors;
if(typeof data12 === "string"){
if(func4(data12) < 1){
const err30 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/0/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
else {
const err31 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
var _valid0 = _errs32 === errors;
valid8 = valid8 || _valid0;
if(!valid8){
const _errs34 = errors;
if(Array.isArray(data12)){
if(data12.length < 1){
const err32 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/1/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
const len1 = data12.length;
for(let i1=0; i1<len1; i1++){
let data13 = data12[i1];
if(typeof data13 === "string"){
if(func4(data13) < 1){
const err33 = {instancePath:instancePath+"/rows/" + i0+"/" + i1,schemaPath:"#/properties/rows/items/anyOf/1/items/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
else {
const err34 = {instancePath:instancePath+"/rows/" + i0+"/" + i1,schemaPath:"#/properties/rows/items/anyOf/1/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
}
else {
const err35 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/1/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
var _valid0 = _errs34 === errors;
valid8 = valid8 || _valid0;
}
if(!valid8){
const err36 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
else {
errors = _errs31;
if(vErrors !== null){
if(_errs31){
vErrors.length = _errs31;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err37 = {instancePath:instancePath+"/rows",schemaPath:"#/properties/rows/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
if(data.cells !== undefined){
let data14 = data.cells;
if(Array.isArray(data14)){
const len2 = data14.length;
for(let i2=0; i2<len2; i2++){
let data15 = data14[i2];
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
if(data15.at === undefined){
const err38 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key6 in data15){
const _errs42 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
const err39 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
var valid13 = _errs42 === errors;
if(!valid13){
const err40 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data15.at !== undefined){
let data16 = data15.at;
if(Array.isArray(data16)){
if(data16.length > 3){
const err41 = {instancePath:instancePath+"/cells/" + i2+"/at",schemaPath:"#/properties/cells/items/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
if(data16.length < 2){
const err42 = {instancePath:instancePath+"/cells/" + i2+"/at",schemaPath:"#/properties/cells/items/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
const len3 = data16.length;
for(let i3=0; i3<len3; i3++){
let data17 = data16[i3];
if(!((typeof data17 == "number") && (!(data17 % 1) && !isNaN(data17)))){
const err43 = {instancePath:instancePath+"/cells/" + i2+"/at/" + i3,schemaPath:"#/properties/cells/items/properties/at/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
}
else {
const err44 = {instancePath:instancePath+"/cells/" + i2+"/at",schemaPath:"#/properties/cells/items/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
}
else {
const err45 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
}
else {
const err46 = {instancePath:instancePath+"/cells",schemaPath:"#/properties/cells/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
if(data.places !== undefined){
let data18 = data.places;
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
for(const key7 in data18){
const _errs49 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err47 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
var valid17 = _errs49 === errors;
if(!valid17){
const err48 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
for(const key8 in data18){
let data19 = data18[key8];
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.at === undefined){
const err49 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
for(const key9 in data19){
if(!((key9 === "at") || (key9 === "size"))){
const err50 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data19.at !== undefined){
let data20 = data19.at;
if(Array.isArray(data20)){
if(data20.length > 3){
const err51 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
if(data20.length < 2){
const err52 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
const len4 = data20.length;
for(let i4=0; i4<len4; i4++){
if(!(typeof data20[i4] == "number")){
const err53 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i4,schemaPath:"#/properties/places/additionalProperties/properties/at/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
}
else {
const err54 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
if(data19.size !== undefined){
let data22 = data19.size;
if(Array.isArray(data22)){
if(data22.length > 3){
const err55 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
if(data22.length < 2){
const err56 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
const len5 = data22.length;
for(let i5=0; i5<len5; i5++){
let data23 = data22[i5];
if(typeof data23 == "number"){
if(data23 <= 0 || isNaN(data23)){
const err57 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i5,schemaPath:"#/properties/places/additionalProperties/properties/size/items/exclusiveMinimum",keyword:"exclusiveMinimum",params:{comparison: ">", limit: 0},message:"must be > 0"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
else {
const err58 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i5,schemaPath:"#/properties/places/additionalProperties/properties/size/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
}
else {
const err59 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
}
else {
const err60 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err61 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
if(data.levels !== undefined){
let data24 = data.levels;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
const err62 = {instancePath:instancePath+"/levels",schemaPath:"#/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
const err63 = {instancePath:instancePath+"/levels",schemaPath:"#/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
}
}
else {
const err64 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
validate19.errors = vErrors;
return errors === 0;
}

export const scenario = validate20;
const schema17 = {"type":"object","additionalProperties":false,"required":["format","scenario","ruleset","seats"],"properties":{"format":{"const":4},"scenario":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"seats":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"behavior":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"referee":{"type":"boolean"}},"required":[]}},"map":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"space":{"type":"object","additionalProperties":false,"properties":{"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"levels":{"type":"integer","minimum":1},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":3}}}},"places":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":3},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":3}},"required":["at"]}}},"required":["width","height"]},"game":{"type":"object"},"entities":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[A-Za-z][A-Za-z0-9_-]*$"},"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object"}},"required":["kind"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}},"end":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"string","minLength":1},"when":{"type":["string","number","boolean"]},"outcome":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["when","outcome"]}},"limits":{"type":"object","additionalProperties":false,"properties":{"maxDecisions":{"type":"integer","minimum":1}},"required":[]}}};
const pattern97 = new RegExp("^[A-Za-z][A-Za-z0-9_-]*$", "u");

function validate20(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.scenario === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "scenario"},message:"must have required property '"+"scenario"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.ruleset === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.seats === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "seats"},message:"must have required property '"+"seats"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema17.properties, key0))){
const err4 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err5 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.scenario !== undefined){
let data1 = data.scenario;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err6 = {instancePath:instancePath+"/scenario",schemaPath:"#/properties/scenario/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/scenario",schemaPath:"#/properties/scenario/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
if(typeof data1.id !== "string"){
const err8 = {instancePath:instancePath+"/scenario/id",schemaPath:"#/properties/scenario/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err9 = {instancePath:instancePath+"/scenario/title",schemaPath:"#/properties/scenario/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
}
else {
const err10 = {instancePath:instancePath+"/scenario",schemaPath:"#/properties/scenario/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
const err11 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
if(data4.version === undefined){
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
const err13 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
const err14 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
const err15 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
else {
const err16 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
}
else {
const err17 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data.seats !== undefined){
let data7 = data.seats;
if(data7 && typeof data7 == "object" && !Array.isArray(data7)){
if(Object.keys(data7).length < 1){
const err18 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
for(const key3 in data7){
const _errs19 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err19 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
var valid3 = _errs19 === errors;
if(!valid3){
const err20 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
for(const key4 in data7){
let data8 = data7[key4];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
for(const key5 in data8){
if(!((key5 === "behavior") || (key5 === "referee"))){
const err21 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/seats/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data8.behavior !== undefined){
let data9 = data8.behavior;
if(typeof data9 === "string"){
if(!pattern2.test(data9)){
const err22 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/behavior",schemaPath:"#/properties/seats/additionalProperties/properties/behavior/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
else {
const err23 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/behavior",schemaPath:"#/properties/seats/additionalProperties/properties/behavior/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
if(data8.referee !== undefined){
if(typeof data8.referee !== "boolean"){
const err24 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/referee",schemaPath:"#/properties/seats/additionalProperties/properties/referee/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
}
else {
const err25 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/seats/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
}
else {
const err26 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.map !== undefined){
let data11 = data.map;
if(typeof data11 === "string"){
if(!pattern0.test(data11)){
const err27 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
else {
const err28 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.space !== undefined){
let data12 = data.space;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.width === undefined){
const err29 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "width"},message:"must have required property '"+"width"+"'"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
if(data12.height === undefined){
const err30 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "height"},message:"must have required property '"+"height"+"'"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
for(const key6 in data12){
if(!(((((key6 === "width") || (key6 === "height")) || (key6 === "levels")) || (key6 === "cells")) || (key6 === "places"))){
const err31 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
if(data12.width !== undefined){
let data13 = data12.width;
if(!((typeof data13 == "number") && (!(data13 % 1) && !isNaN(data13)))){
const err32 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
if(typeof data13 == "number"){
if(data13 < 1 || isNaN(data13)){
const err33 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
}
if(data12.height !== undefined){
let data14 = data12.height;
if(!((typeof data14 == "number") && (!(data14 % 1) && !isNaN(data14)))){
const err34 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
if(typeof data14 == "number"){
if(data14 < 1 || isNaN(data14)){
const err35 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
}
if(data12.levels !== undefined){
let data15 = data12.levels;
if(!((typeof data15 == "number") && (!(data15 % 1) && !isNaN(data15)))){
const err36 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
if(typeof data15 == "number"){
if(data15 < 1 || isNaN(data15)){
const err37 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
}
if(data12.cells !== undefined){
let data16 = data12.cells;
if(Array.isArray(data16)){
const len0 = data16.length;
for(let i0=0; i0<len0; i0++){
let data17 = data16[i0];
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.at === undefined){
const err38 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key7 in data17){
const _errs43 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err39 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
var valid9 = _errs43 === errors;
if(!valid9){
const err40 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data17.at !== undefined){
let data18 = data17.at;
if(Array.isArray(data18)){
if(data18.length > 3){
const err41 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
if(data18.length < 2){
const err42 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
const len1 = data18.length;
for(let i1=0; i1<len1; i1++){
let data19 = data18[i1];
if(!((typeof data19 == "number") && (!(data19 % 1) && !isNaN(data19)))){
const err43 = {instancePath:instancePath+"/space/cells/" + i0+"/at/" + i1,schemaPath:"#/properties/space/properties/cells/items/properties/at/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
}
else {
const err44 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
}
else {
const err45 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
}
else {
const err46 = {instancePath:instancePath+"/space/cells",schemaPath:"#/properties/space/properties/cells/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
if(data12.places !== undefined){
let data20 = data12.places;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
for(const key8 in data20){
const _errs50 = errors;
if(typeof key8 === "string"){
if(!pattern2.test(key8)){
const err47 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key8};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
var valid13 = _errs50 === errors;
if(!valid13){
const err48 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/propertyNames",keyword:"propertyNames",params:{propertyName: key8},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
for(const key9 in data20){
let data21 = data20[key9];
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
if(data21.at === undefined){
const err49 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
for(const key10 in data21){
if(!((key10 === "at") || (key10 === "size"))){
const err50 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data21.at !== undefined){
let data22 = data21.at;
if(Array.isArray(data22)){
if(data22.length > 3){
const err51 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
if(data22.length < 2){
const err52 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
const len2 = data22.length;
for(let i2=0; i2<len2; i2++){
if(!(typeof data22[i2] == "number")){
const err53 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i2,schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
}
else {
const err54 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
if(data21.size !== undefined){
let data24 = data21.size;
if(Array.isArray(data24)){
if(data24.length > 3){
const err55 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
if(data24.length < 2){
const err56 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
const len3 = data24.length;
for(let i3=0; i3<len3; i3++){
let data25 = data24[i3];
if(typeof data25 == "number"){
if(data25 <= 0 || isNaN(data25)){
const err57 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i3,schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/items/exclusiveMinimum",keyword:"exclusiveMinimum",params:{comparison: ">", limit: 0},message:"must be > 0"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
else {
const err58 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i3,schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
}
else {
const err59 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
}
else {
const err60 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err61 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
}
else {
const err62 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
if(data.game !== undefined){
let data26 = data.game;
if(!(data26 && typeof data26 == "object" && !Array.isArray(data26))){
const err63 = {instancePath:instancePath+"/game",schemaPath:"#/properties/game/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
if(data.entities !== undefined){
let data27 = data.entities;
if(Array.isArray(data27)){
const len4 = data27.length;
for(let i4=0; i4<len4; i4++){
let data28 = data27[i4];
if(data28 && typeof data28 == "object" && !Array.isArray(data28)){
if(data28.kind === undefined){
const err64 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
for(const key11 in data28){
if(!(((key11 === "id") || (key11 === "kind")) || (key11 === "fields"))){
const err65 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data28.id !== undefined){
let data29 = data28.id;
if(typeof data29 === "string"){
if(!pattern97.test(data29)){
const err66 = {instancePath:instancePath+"/entities/" + i4+"/id",schemaPath:"#/properties/entities/items/properties/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z][A-Za-z0-9_-]*$"},message:"must match pattern \""+"^[A-Za-z][A-Za-z0-9_-]*$"+"\""};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
}
else {
const err67 = {instancePath:instancePath+"/entities/" + i4+"/id",schemaPath:"#/properties/entities/items/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
}
if(data28.kind !== undefined){
let data30 = data28.kind;
if(typeof data30 === "string"){
if(!pattern2.test(data30)){
const err68 = {instancePath:instancePath+"/entities/" + i4+"/kind",schemaPath:"#/properties/entities/items/properties/kind/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
else {
const err69 = {instancePath:instancePath+"/entities/" + i4+"/kind",schemaPath:"#/properties/entities/items/properties/kind/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
if(data28.fields !== undefined){
let data31 = data28.fields;
if(!(data31 && typeof data31 == "object" && !Array.isArray(data31))){
const err70 = {instancePath:instancePath+"/entities/" + i4+"/fields",schemaPath:"#/properties/entities/items/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err71 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
}
}
else {
const err72 = {instancePath:instancePath+"/entities",schemaPath:"#/properties/entities/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data.links !== undefined){
let data32 = data.links;
if(Array.isArray(data32)){
const len5 = data32.length;
for(let i5=0; i5<len5; i5++){
let data33 = data32[i5];
if(data33 && typeof data33 == "object" && !Array.isArray(data33)){
if(data33.rel === undefined){
const err73 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
if(data33.from === undefined){
const err74 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
if(data33.to === undefined){
const err75 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
for(const key12 in data33){
if(!(((key12 === "rel") || (key12 === "from")) || (key12 === "to"))){
const err76 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data33.rel !== undefined){
let data34 = data33.rel;
if(typeof data34 === "string"){
if(!pattern2.test(data34)){
const err77 = {instancePath:instancePath+"/links/" + i5+"/rel",schemaPath:"#/properties/links/items/properties/rel/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
}
else {
const err78 = {instancePath:instancePath+"/links/" + i5+"/rel",schemaPath:"#/properties/links/items/properties/rel/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
if(data33.from !== undefined){
if(typeof data33.from !== "string"){
const err79 = {instancePath:instancePath+"/links/" + i5+"/from",schemaPath:"#/properties/links/items/properties/from/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
if(data33.to !== undefined){
if(typeof data33.to !== "string"){
const err80 = {instancePath:instancePath+"/links/" + i5+"/to",schemaPath:"#/properties/links/items/properties/to/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
}
else {
const err81 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
}
else {
const err82 = {instancePath:instancePath+"/links",schemaPath:"#/properties/links/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
if(data.end !== undefined){
let data37 = data.end;
if(Array.isArray(data37)){
const len6 = data37.length;
for(let i6=0; i6<len6; i6++){
let data38 = data37[i6];
if(data38 && typeof data38 == "object" && !Array.isArray(data38)){
if(data38.when === undefined){
const err83 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/required",keyword:"required",params:{missingProperty: "when"},message:"must have required property '"+"when"+"'"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
if(data38.outcome === undefined){
const err84 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/required",keyword:"required",params:{missingProperty: "outcome"},message:"must have required property '"+"outcome"+"'"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
for(const key13 in data38){
if(!(((key13 === "at") || (key13 === "when")) || (key13 === "outcome"))){
const err85 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key13},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
}
if(data38.at !== undefined){
let data39 = data38.at;
if(typeof data39 === "string"){
if(func4(data39) < 1){
const err86 = {instancePath:instancePath+"/end/" + i6+"/at",schemaPath:"#/properties/end/items/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
else {
const err87 = {instancePath:instancePath+"/end/" + i6+"/at",schemaPath:"#/properties/end/items/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
if(data38.when !== undefined){
let data40 = data38.when;
if(((typeof data40 !== "string") && (!(typeof data40 == "number"))) && (typeof data40 !== "boolean")){
const err88 = {instancePath:instancePath+"/end/" + i6+"/when",schemaPath:"#/properties/end/items/properties/when/type",keyword:"type",params:{type: schema17.properties.end.items.properties.when.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
if(data38.outcome !== undefined){
let data41 = data38.outcome;
if(data41 && typeof data41 == "object" && !Array.isArray(data41)){
for(const key14 in data41){
const _errs98 = errors;
if(typeof key14 === "string"){
if(!pattern2.test(key14)){
const err89 = {instancePath:instancePath+"/end/" + i6+"/outcome",schemaPath:"#/properties/end/items/properties/outcome/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key14};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
var valid29 = _errs98 === errors;
if(!valid29){
const err90 = {instancePath:instancePath+"/end/" + i6+"/outcome",schemaPath:"#/properties/end/items/properties/outcome/propertyNames",keyword:"propertyNames",params:{propertyName: key14},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
for(const key15 in data41){
let data42 = data41[key15];
if(((typeof data42 !== "string") && (!(typeof data42 == "number"))) && (typeof data42 !== "boolean")){
const err91 = {instancePath:instancePath+"/end/" + i6+"/outcome/" + key15.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/end/items/properties/outcome/additionalProperties/type",keyword:"type",params:{type: schema17.properties.end.items.properties.outcome.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
}
else {
const err92 = {instancePath:instancePath+"/end/" + i6+"/outcome",schemaPath:"#/properties/end/items/properties/outcome/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
}
else {
const err93 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
}
else {
const err94 = {instancePath:instancePath+"/end",schemaPath:"#/properties/end/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data.limits !== undefined){
let data43 = data.limits;
if(data43 && typeof data43 == "object" && !Array.isArray(data43)){
for(const key16 in data43){
if(!(key16 === "maxDecisions")){
const err95 = {instancePath:instancePath+"/limits",schemaPath:"#/properties/limits/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key16},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
}
if(data43.maxDecisions !== undefined){
let data44 = data43.maxDecisions;
if(!((typeof data44 == "number") && (!(data44 % 1) && !isNaN(data44)))){
const err96 = {instancePath:instancePath+"/limits/maxDecisions",schemaPath:"#/properties/limits/properties/maxDecisions/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
if(typeof data44 == "number"){
if(data44 < 1 || isNaN(data44)){
const err97 = {instancePath:instancePath+"/limits/maxDecisions",schemaPath:"#/properties/limits/properties/maxDecisions/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
}
}
}
else {
const err98 = {instancePath:instancePath+"/limits",schemaPath:"#/properties/limits/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
}
else {
const err99 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
validate20.errors = vErrors;
return errors === 0;
}
