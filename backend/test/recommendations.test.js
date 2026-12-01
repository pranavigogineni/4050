const { test } = require('node:test');
const assert = require('node:assert/strict');
const { OllamaAdapter, OllamaRecommendationService } = require('../recommendations/service');
test('AI adapter filters invented IDs and duplicates and sends no account identifiers', async () => {
  const originalFetch = global.fetch, originalModel = process.env.AI_MODEL;
  process.env.AI_MODEL = 'qwen3:0.6b';
  global.fetch = async (url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.stream,false); assert.equal(request.format.type,'object'); assert.equal(options.redirect,'error'); assert.equal(request.think,false);
    assert.deepEqual(JSON.parse(request.messages[1].content).preferences,{favorites:[1],watched:[]});
    return { ok:true,json:async()=>({message:{content:'{"movie_ids":[999,1,1,"1"]}'}}) };
  };
  try { assert.deepEqual(await new OllamaAdapter().rank([{id:1,title:'Movie',genres:['Drama']}],{favorites:[1],watched:[]}),[1]); }
  finally { global.fetch=originalFetch; if(originalModel===undefined) delete process.env.AI_MODEL; else process.env.AI_MODEL=originalModel; }
});
test('provider failure gives honest fallback, excludes watched movies, and caches requests', async () => {
  let calls=0;
  const pool={query:async sql=>({rows:sql.includes('FROM movies') ? [{id:1,title:'One',genres:['Drama']},{id:2,title:'Two',genres:['Drama']}] : sql.includes('customer_favorites') ? [{movie_id:1}] : [{movie_id:1}]})};
  const service=new OllamaRecommendationService(pool);
  service.createProvider=()=>({rank:async()=>{calls++;throw new Error('Offline');}});
  const [a,b]=await Promise.all([service.recommend(1),service.recommend(1)]);
  assert.equal(a.source,'fallback'); assert.deepEqual(a.movies.map(m=>m.id),[2]);
  assert.deepEqual(a,b); assert.equal(calls,1);
});

test('AI refuses remote endpoints and unapproved cloud models before sending data', async () => {
  const originalFetch=global.fetch, originalModel=process.env.AI_MODEL, originalUrl=process.env.AI_BASE_URL;
  global.fetch=async()=>{assert.fail('Disallowed AI request must never reach fetch');};
  try {
    process.env.AI_MODEL='qwen3:0.6b';
    for(const url of ['https://example.com','http://127.0.0.1.example.com:11434','http://user:pass@127.0.0.1:11434','http://127.0.0.1:11434/remote']) {
      process.env.AI_BASE_URL=url;
      await assert.rejects(new OllamaAdapter().rank([],{}),/loopback/);
    }
    process.env.AI_BASE_URL='http://127.0.0.1:11434';process.env.AI_MODEL='qwen3:cloud';
    await assert.rejects(new OllamaAdapter().rank([],{}),/approved local model/);
  } finally {
    global.fetch=originalFetch;
    for(const [key,value] of [['AI_MODEL',originalModel],['AI_BASE_URL',originalUrl]]) {
      if(value===undefined) delete process.env[key];else process.env[key]=value;
    }
  }
});

test('favorite additions, removals and new bookings invalidate cached and in-flight recommendations', async () => {
  let favorites=[], watched=[], calls=0, release;
  const pool={query:async sql=>({rows:sql.includes('customer_favorites') ? favorites.map(movie_id=>({movie_id})) : sql.includes('FROM bookings') ? watched.map(movie_id=>({movie_id})) : [{id:1,title:'Drama',genres:['Drama']},{id:2,title:'Comedy',genres:['Comedy']}]})};
  const service=new OllamaRecommendationService(pool);
  const seen=[];
  service.createProvider=()=>({rank:async (catalog,preferences)=>{
    calls++; seen.push(preferences);
    if(calls===1) await new Promise(resolve=>{release=resolve;});
    return preferences.favorites.includes(2) ? [2] : [1];
  }});
  const old=service.recommend(1);
  while(!release) await new Promise(resolve=>setImmediate(resolve));
  favorites=[2];
  const fresh=await service.recommend(1);
  assert.equal(fresh.movies[0].id,2); assert.equal(calls,2);
  release(); await old;
  assert.equal((await service.recommend(1)).movies[0].id,2); assert.equal(calls,2);
  favorites=[];
  assert.equal((await service.recommend(1)).movies[0].id,1); assert.equal(calls,3);
  watched=[1]; await service.recommend(1);
  assert.equal(calls,4); assert.deepEqual(seen.at(-1),{favorites:[],watched:[1]});
});
