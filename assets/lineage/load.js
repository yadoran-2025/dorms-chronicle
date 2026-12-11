import {buildLineage} from './layout.js';
import sample from './sample-japan.js';

try{
 Object.assign(window,buildLineage(sample));
 document.body.append(Object.assign(document.createElement('script'),{src:'./assets/lineage/engine.js'}));
}catch(error){
 document.body.textContent=error.message;
}
