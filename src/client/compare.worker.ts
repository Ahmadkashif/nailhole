import { compare, type Picture } from "@/engine/compare";
self.onmessage = (e: MessageEvent<{ before: Picture; after: Picture }>) => { self.postMessage(compare(e.data.before, e.data.after)); };
