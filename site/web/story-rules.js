import {t} from './copy/index.js';
import {TWISTS} from './era.js';

export const storyCount=TWISTS.length;
export function startStory(index,day){
 return {index:((Number(index)||0)%storyCount+storyCount)%storyCount,day,choices:[]};
}
export function storyChoose(state,choice){
 if(!Number.isInteger(choice)||choice<0||choice>2||state.choices.length>=3)return state;
 return {...state,choices:[...state.choices,choice]};
}
export function storyScene(state){
 const original=TWISTS[state.index],stage=state.choices.length,key='pilotFeedback.stories.'+state.index+'.';
 const choices=field=>[0,1,2].map(i=>t(key+field+'.'+i));
 if(stage===0)return {title:original.title,stage,text:original.q,options:original.a};
 if(stage===1)return {title:original.title,stage,text:original.r[state.choices[0]],prompt:t(key+'prompt'),options:choices('choices')};
 if(stage===2)return {title:original.title,stage,text:t(key+'results.'+state.choices[1]),prompt:t(key+'lastPrompt'),options:choices('lastChoices')};
 return {title:original.title,stage,text:t(key+'end.'+state.choices[2]),options:[]};
}
