// Disposable GitHub-hosted CI only. No user database URLs or external DB credentials.
export function registryProviderPlan(selection) {
  const providers=['sqlite','postgresql','mysql'];
  if(selection==='none')return [];
  if(selection==='all')return providers;
  if(providers.includes(selection))return [selection];
  throw Error('Invalid registry acceptance provider');
}
export function registryDatabase(provider) {
  switch(provider){
    case 'sqlite':return {url:'file:./dev.db'};
    case 'postgresql':return {
      url:'postgresql://fixture:fixture@localhost:5432/openadminjs?schema=public',
      image:'postgres:16@sha256:ce81150802644ddfac1db4da9e63be6f2a3818aa6ee98a7a28838aeea65dc37a',
      args:['-p','127.0.0.1:5432:5432','-e','POSTGRES_USER=fixture','-e','POSTGRES_PASSWORD=fixture','-e','POSTGRES_DB=openadminjs'],
      ready:['pg_isready','-h','127.0.0.1','-U','fixture','-d','openadminjs']
    };
    case 'mysql':return {
      url:'mysql://fixture:fixture@localhost:3306/openadminjs',
      image:'mysql:8@sha256:8c233bad33d520a7aae1c1e619c3a9775f4a1ba2d463d692fada04ec7f40be00',
      args:['-p','127.0.0.1:3306:3306','-e','MYSQL_ROOT_PASSWORD=local','-e','MYSQL_USER=fixture','-e','MYSQL_PASSWORD=fixture','-e','MYSQL_DATABASE=openadminjs'],
      ready:['mysql','--protocol=TCP','-h','127.0.0.1','-ufixture','-pfixture','-Dopenadminjs','-e','SELECT 1']
    };
    default:throw Error('Invalid registry acceptance provider');
  }
}
export async function withRegistryDatabase(provider,{ci,runId,attempt,exec,wait},action){
  const db=registryDatabase(provider);
  if(!db.image)return action(db.url);
  if(ci!==true||!/^\d+$/.test(runId??'')||!/^\d+$/.test(attempt??''))throw Error('Disposable registry provider requires CI identity');
  const name='oa-registry-'+provider+'-'+runId+'-'+attempt;
  // Do not remove an existing container: only clean up one we created successfully.
  const created=await exec(['run','-d','--name',name,'--label','openadminjs.registry-acceptance='+runId+'-'+attempt,...db.args,db.image]);
  if(!created)throw Error('Disposable '+provider+' start failed');
  try{
    let ready=false;
    for(let i=0;i<60;i++){
      if(await exec(['exec',name,...db.ready])){ready=true;break;}
      if(i<59)await wait();
    }
    if(!ready)throw Error('Disposable '+provider+' readiness failed');
    return await action(db.url);
  }finally{
    if(!await exec(['rm','-f',name]))throw Error('Disposable '+provider+' cleanup failed');
  }
}
