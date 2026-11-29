// Adapted from user-provided MIT OCR lazy-load package.
export interface OCRRegion { id:string; x:number; y:number; width:number; height:number; pageIndex:number; priority:number; }
export interface OCRResult { regionId:string; text:string; confidence:number; words:Array<{text:string;confidence:number;bbox:{x0:number;y0:number;x1:number;y1:number}|null}>; processingTimeMs:number; fromCache:boolean; qualification:'UNVERIFIED_LOCAL_OCR_NOT_SOURCE_TRUTH'; }
export type OCRStatus='pending'|'queued'|'processing'|'completed'|'error'|'cancelled';
export interface OCRQueueOptions { language?:string; maxConcurrentJobs?:1; viewportRootMargin?:string; tileWidth?:number; tileHeight?:number; enableCache?:boolean; }
export interface ViewportRegion { id:string; element:HTMLElement; bounds:DOMRect; pageIndex:number; imageIndex:number; priority:number; isVisible:boolean; wasVisible:boolean; }
export interface OCREvent { type:string; regionId:string; data?:{result?:OCRResult;error?:string}; }
export declare class OCRQueue{
 constructor(options?:OCRQueueOptions);
 initialize():Promise<unknown>;
 setPageSource(pageIndex:number,bitmap:ImageBitmap):void;
 registerPage(pageIndex:number,regions:OCRRegion[]):void;
 observeViewport(container?:Window|HTMLElement):boolean;
 addViewportRegion(region:ViewportRegion):void;
 getResult(regionId:string):Promise<OCRResult>;
 cancelRegion(regionId:string):void;
 destroy():Promise<void>;
 on(name:string,listener:(event:OCREvent)=>void):()=>void;
}
export declare class OCRRegion{constructor(region:OCRRegion);}
export declare class ViewportRegion{constructor(region:ViewportRegion);}
