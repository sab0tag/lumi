// Illustrative contracts; adapt to actual engine and validate units.
export type Vec3 = readonly [number,number,number];
export interface ResonanceEvent {id:string;origin:Vec3;amplitude:number;frequency:number;propagationSpeed:number;maxRadius:number;emittedAt:number;sourceEntityId:string}
export interface ResonanceReceiver {sensitivity:number;frequencyResponse:number[];activationThreshold:number;cooldownMs:number;onResonance(event:ResonanceEvent):void}
export interface AssetManifestEntry {id:string;version:string;sourceFile:string;runtimeFile:string;license:string;triangleCount:number;textureMemoryEstimate:number;lodLevels:string[];boundingBox:number[];collisionProxy?:string;biomeTags:string[];materialSlots:string[]}
export interface MusicalWorldState {biomeId:string;playerSpeed:number;altitude:number;resonanceIntensity:number;nearbyPlayers:number;weatherIntensity:number;emotionalPhase:string}
export function resonance(e:ResonanceEvent,d:number,elapsedSeconds:number,alpha:number,sigma:number):number {if(elapsedSeconds<0||d<0||d>e.maxRadius||sigma<=0)return 0;return e.amplitude*Math.exp(-alpha*d-((d-e.propagationSpeed*elapsedSeconds)**2)/(2*sigma*sigma));}
