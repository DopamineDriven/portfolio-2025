// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, { get: (a, b) => (typeof require !== "undefined" ? require : a)[b] }) : x)(function(x) {
	if (typeof require !== "undefined") return require.apply(this, arguments);
	throw Error("Calling `require` for \"" + x + "\" in an environment that doesn't expose the `require` function. See https://rolldown.rs/in-depth/bundling-cjs#require-external-modules for more details.");
});
// ../../../node_modules/.store/@emnapi-wasi-threads-npm-2.3.0-fc2c38e03b/package/dist/wasi-threads.js
const _WebAssembly$2 = typeof WebAssembly !== "undefined" ? WebAssembly : typeof WXWebAssembly !== "undefined" ? WXWebAssembly : void 0;
const ENVIRONMENT_IS_NODE = typeof process === "object" && process !== null && typeof process.versions === "object" && process.versions !== null && typeof process.versions.node === "string";
function getPostMessage(options) {
	return typeof options?.postMessage === "function" ? options.postMessage : typeof postMessage === "function" ? postMessage : void 0;
}
function normalizeError(value) {
	if (value instanceof Error) return value;
	if (typeof value === "object" && value !== null && "error" in value) {
		const nested = value.error;
		if (nested !== void 0 && nested !== value) return normalizeError(nested);
	}
	const record = typeof value === "object" && value !== null ? value : void 0;
	const message = record?.message !== void 0 ? String(record.message) : typeof value === "string" ? value : "Worker sent an unknown error";
	const name = record?.name !== void 0 ? String(record.name) : "Error";
	let error;
	try {
		error = new (name === "RuntimeError" ? _WebAssembly$2?.RuntimeError ?? Error : Error)(message);
	} catch (_) {
		error = new Error(message);
	}
	error.name = name;
	if (record?.stack !== void 0) Object.defineProperty(error, "stack", {
		value: String(record.stack),
		writable: true,
		enumerable: false,
		configurable: true
	});
	if (record?.cause !== void 0) Object.defineProperty(error, "cause", {
		value: record.cause,
		writable: true,
		enumerable: false,
		configurable: true
	});
	return error;
}
function serializeError(value) {
	const error = normalizeError(value);
	const serialized = {
		name: error.name,
		message: error.message
	};
	if (error.stack !== void 0) serialized.stack = error.stack;
	if ("cause" in error && error.cause !== void 0) serialized.cause = error.cause;
	return serialized;
}
function deserializeError(value) {
	return normalizeError(value);
}
function serializeErrorToBuffer(sab, code, error) {
	const i32array = new Int32Array(sab);
	Atomics.store(i32array, 0, code);
	if (code > 1 && error) {
		const name = error.name;
		const message = error.message;
		const stack = error.stack ?? "";
		const nameBuffer = new TextEncoder().encode(name);
		const messageBuffer = new TextEncoder().encode(message);
		const stackBuffer = new TextEncoder().encode(stack);
		Atomics.store(i32array, 1, nameBuffer.length);
		Atomics.store(i32array, 2, messageBuffer.length);
		Atomics.store(i32array, 3, stackBuffer.length);
		const buffer = new Uint8Array(sab);
		buffer.set(nameBuffer, 16);
		buffer.set(messageBuffer, 16 + nameBuffer.length);
		buffer.set(stackBuffer, 16 + nameBuffer.length + messageBuffer.length);
	}
}
function deserializeErrorFromBuffer(sab) {
	const i32array = new Int32Array(sab);
	if (Atomics.load(i32array, 0) <= 1) return null;
	const nameLength = Atomics.load(i32array, 1);
	const messageLength = Atomics.load(i32array, 2);
	const stackLength = Atomics.load(i32array, 3);
	const buffer = new Uint8Array(sab);
	const nameBuffer = buffer.slice(16, 16 + nameLength);
	const messageBuffer = buffer.slice(16 + nameLength, 16 + nameLength + messageLength);
	const stackBuffer = buffer.slice(16 + nameLength + messageLength, 16 + nameLength + messageLength + stackLength);
	const name = new TextDecoder().decode(nameBuffer);
	const message = new TextDecoder().decode(messageBuffer);
	const stack = new TextDecoder().decode(stackBuffer);
	const error = new (globalThis[name] ?? (name === "RuntimeError" ? _WebAssembly$2.RuntimeError ?? Error : Error))(message);
	Object.defineProperty(error, "stack", {
		value: stack,
		writable: true,
		enumerable: false,
		configurable: true
	});
	return error;
}
const deserizeErrorFromBuffer = deserializeErrorFromBuffer;
function isSharedArrayBuffer(value) {
	return typeof SharedArrayBuffer === "function" && value instanceof SharedArrayBuffer || Object.prototype.toString.call(value) === "[object SharedArrayBuffer]";
}
function isTrapError(e) {
	try {
		return e instanceof _WebAssembly$2.RuntimeError || e?.name === "RuntimeError";
	} catch (_) {
		return e?.name === "RuntimeError";
	}
}
function createMessage(type, payload) {
	return { __emnapi__: {
		type,
		payload
	} };
}
function checkSharedWasmMemory(wasmMemory) {
	if (wasmMemory) {
		if (!isSharedArrayBuffer(wasmMemory.buffer)) throw new Error("Multithread features require shared wasm memory. Try to compile with `-matomics -mbulk-memory` and use `--import-memory --shared-memory` during linking, then create WebAssembly.Memory with `shared: true` option");
	} else if (typeof SharedArrayBuffer === "undefined") throw new Error("Current environment does not support SharedArrayBuffer, threads are not available!");
}
function getReuseWorker(value) {
	if (typeof value === "boolean") return value ? {
		size: 0,
		strict: false
	} : false;
	if (typeof value === "number") {
		if (!(value >= 0)) throw new RangeError("reuseWorker: size must be a non-negative integer");
		return {
			size: value,
			strict: false
		};
	}
	if (!value) return false;
	const size = Number(value.size) || 0;
	const strict = Boolean(value.strict);
	if (!(size > 0) && strict) throw new RangeError("reuseWorker: size must be set to positive integer if strict is set to true");
	return {
		size,
		strict
	};
}
let nextWorkerID = 0;
var ThreadManager = class {
	get nextWorkerID() {
		return nextWorkerID;
	}
	get fatalError() {
		return this._fatalError;
	}
	constructor(options) {
		this.unusedWorkers = [];
		this.pthreads = Object.create(null);
		this.wasmModule = null;
		this.wasmMemory = null;
		this.messageEvents = /* @__PURE__ */ new WeakMap();
		this.registeredWorkers = /* @__PURE__ */ new Set();
		this.expectedTerminations = /* @__PURE__ */ new WeakSet();
		this.loadRejects = /* @__PURE__ */ new WeakMap();
		if (!options) throw new TypeError("ThreadManager(): options is not provided");
		if ("childThread" in options) this._childThread = Boolean(options.childThread);
		else this._childThread = false;
		if (this._childThread) {
			this._onCreateWorker = void 0;
			this._reuseWorker = false;
			this._beforeLoad = void 0;
		} else {
			this._onCreateWorker = options.onCreateWorker;
			this._reuseWorker = getReuseWorker(options.reuseWorker);
			this._beforeLoad = options.beforeLoad;
		}
		this.printErr = options.printErr ?? console.error.bind(console);
		this.threadSpawn = options.threadSpawn;
	}
	init() {
		if (!this._childThread) this.initMainThread();
	}
	initMainThread() {
		this.preparePool();
	}
	preparePool() {
		if (this._reuseWorker) {
			if (this._reuseWorker.size) {
				let pthreadPoolSize = this._reuseWorker.size;
				while (pthreadPoolSize--) this.allocatePoolWorker();
			}
		}
	}
	shouldPreloadWorkers() {
		return !this._childThread && this._reuseWorker && this._reuseWorker.size > 0;
	}
	loadWasmModuleToAllWorkers() {
		const promises = Array(this.unusedWorkers.length);
		for (let i = 0; i < this.unusedWorkers.length; ++i) {
			const worker = this.unusedWorkers[i];
			if (ENVIRONMENT_IS_NODE) worker.ref();
			promises[i] = this.loadWasmModuleToWorker(worker).then((w) => {
				if (ENVIRONMENT_IS_NODE) worker.unref();
				return w;
			}, (e) => {
				if (ENVIRONMENT_IS_NODE) worker.unref();
				throw e;
			});
		}
		return Promise.all(promises).catch((err) => {
			this.terminateAllThreads();
			throw err;
		});
	}
	preloadWorkers() {
		if (this.shouldPreloadWorkers()) return this.loadWasmModuleToAllWorkers();
		return Promise.resolve([]);
	}
	setup(wasmModule, wasmMemory) {
		this.wasmModule = wasmModule;
		this.wasmMemory = wasmMemory;
	}
	assertRunning() {
		if (this._fatalError) throw this._fatalError;
	}
	fail(value, rethrow) {
		if (this._fatalError) return;
		this._fatalError = normalizeError(value);
		this.shutdownAllWorkers(false, this._fatalError);
		if (rethrow) {
			const error = this._fatalError;
			Promise.resolve().then(() => {
				throw error;
			});
		}
	}
	markId(worker) {
		this.assertRunning();
		if (worker.__emnapi_tid) return worker.__emnapi_tid;
		const tid = nextWorkerID + 43;
		nextWorkerID = (nextWorkerID + 1) % 536870869;
		this.pthreads[tid] = worker;
		worker.__emnapi_tid = tid;
		return tid;
	}
	returnWorkerToPool(worker) {
		if (this._fatalError) {
			this.terminateWorker(worker);
			return;
		}
		var tid = worker.__emnapi_tid;
		if (tid !== void 0) delete this.pthreads[tid];
		this.unusedWorkers.push(worker);
		delete worker.__emnapi_tid;
		if (ENVIRONMENT_IS_NODE) worker.unref();
	}
	loadWasmModuleToWorker(worker, sab) {
		this.assertRunning();
		if (worker.whenLoaded) return worker.whenLoaded;
		this.registeredWorkers.add(worker);
		const err = this.printErr;
		const beforeLoad = this._beforeLoad;
		const _this = this;
		worker.whenLoaded = new Promise((resolve, reject) => {
			const handleError = function(e) {
				if (_this.expectedTerminations.has(worker)) return;
				let message = "worker sent an error!";
				if (worker.__emnapi_tid !== void 0) message = "worker (tid = " + worker.__emnapi_tid + ") sent an error!";
				const error = normalizeError(e);
				if (error.message) err(message + " " + error.message);
				else err(message);
				if (!worker.loaded) {
					reject(error);
					_this.dropFailedLoad(worker);
					return;
				}
				_this.fail(error, !ENVIRONMENT_IS_NODE);
				if (ENVIRONMENT_IS_NODE) throw error;
			};
			const handleMessage = (data) => {
				if (data.__emnapi__) {
					const type = data.__emnapi__.type;
					const payload = data.__emnapi__.payload;
					if (type === "loaded") {
						worker.loaded = true;
						this.loadRejects.delete(worker);
						if (ENVIRONMENT_IS_NODE && !worker.__emnapi_tid) worker.unref();
						resolve(worker);
					} else if (type === "cleanup-thread") {
						if (payload.tid in this.pthreads) this.cleanThread(worker, payload.tid);
					} else if (type === "spawn-thread") this.threadSpawn(payload.startArg, payload.errorOrTid);
					else if (type === "terminate-all-threads") this.terminateAllThreads();
					else if (type === "thread-error") {
						const threadError = payload;
						const error = deserializeError(threadError.error);
						if (!worker.loaded && threadError.phase === "load") {
							reject(error);
							this.dropFailedLoad(worker);
						} else this.fail(error, true);
					}
				}
			};
			worker.onmessage = (e) => {
				handleMessage(e.data);
				this.fireMessageEvent(worker, e);
			};
			worker.onerror = handleError;
			worker.onmessageerror = (e) => {
				handleError(normalizeError(e));
			};
			if (ENVIRONMENT_IS_NODE) {
				worker.on("message", function(data) {
					worker.onmessage?.({ data });
				});
				worker.on("error", function(e) {
					worker.onerror?.(e);
				});
				worker.on("messageerror", function(e) {
					handleError(normalizeError(e));
				});
				worker.on("exit", function(code) {
					if (!_this.expectedTerminations.has(worker)) handleError(/* @__PURE__ */ new Error("Worker stopped with exit code " + code));
				});
				worker.on("detachedExit", function() {});
			}
			this.loadRejects.set(worker, reject);
			try {
				if (typeof beforeLoad === "function") beforeLoad(worker);
				worker.postMessage(createMessage("load", {
					wasmModule: this.wasmModule,
					wasmMemory: this.wasmMemory,
					sab
				}));
			} catch (caughtError) {
				let error = caughtError;
				try {
					checkSharedWasmMemory(this.wasmMemory);
				} catch (memoryError) {
					error = memoryError;
				}
				reject(error);
				this.dropFailedLoad(worker);
			}
		});
		return worker.whenLoaded;
	}
	allocateUnusedWorker() {
		this.assertRunning();
		const _onCreateWorker = this._onCreateWorker;
		if (typeof _onCreateWorker !== "function") throw new TypeError("`options.onCreateWorker` is not provided");
		const worker = _onCreateWorker({
			type: "thread",
			name: "emnapi-pthread"
		});
		this.registeredWorkers.add(worker);
		this.unusedWorkers.push(worker);
		return worker;
	}
	allocatePoolWorker() {
		const worker = this.allocateUnusedWorker();
		if (ENVIRONMENT_IS_NODE) {
			worker.once("message", () => {});
			worker.unref();
		}
		return worker;
	}
	dropFailedLoad(worker) {
		const idle = this.unusedWorkers.indexOf(worker) !== -1;
		this.loadRejects.delete(worker);
		this.terminateWorker(worker);
		if (idle && !this._fatalError) this.allocatePoolWorker();
	}
	getNewWorker(sab) {
		this.assertRunning();
		if (this._reuseWorker) {
			if (this.unusedWorkers.length === 0) {
				if (this._reuseWorker.strict) {
					if (!ENVIRONMENT_IS_NODE) {
						(0, this.printErr)("Tried to spawn a new thread, but the thread pool is exhausted.\nThis might result in a deadlock unless some threads eventually exit or the code explicitly breaks out to the event loop.");
						return;
					}
				}
				return this.allocateAndLoadWorker(sab);
			}
			const worker = this.unusedWorkers.pop();
			if (!worker.whenLoaded) this.loadWasmModuleToWorker(worker, sab);
			return worker;
		}
		return this.allocateAndLoadWorker(sab);
	}
	allocateAndLoadWorker(sab) {
		const worker = this.allocateUnusedWorker();
		this.unusedWorkers.pop();
		this.loadWasmModuleToWorker(worker, sab);
		return this.expectedTerminations.has(worker) ? void 0 : worker;
	}
	cleanThread(worker, tid, force) {
		if (!force && this._reuseWorker) this.returnWorkerToPool(worker);
		else {
			delete this.pthreads[tid];
			this.terminateWorker(worker);
			delete worker.__emnapi_tid;
		}
	}
	terminateWorker(worker) {
		const tid = worker.__emnapi_tid;
		this.expectedTerminations.add(worker);
		this.registeredWorkers.delete(worker);
		const index = this.unusedWorkers.indexOf(worker);
		if (index !== -1) this.unusedWorkers.splice(index, 1);
		this.loadRejects.delete(worker);
		this.messageEvents.get(worker)?.clear();
		this.messageEvents.delete(worker);
		worker.onmessage = (e) => {
			if (e.data.__emnapi__) {
				const type = e.data.__emnapi__.type;
				if (type === "loaded") return;
				(0, this.printErr)("received \"" + type + "\" command from terminated worker: " + tid);
			}
		};
		return Promise.resolve(worker.terminate());
	}
	terminateAllThreads() {
		this.shutdownAllWorkers(true);
	}
	shutdownAllWorkers(recreatePool, reason) {
		(/* @__PURE__ */ new Set([
			...this.registeredWorkers,
			...Object.values(this.pthreads),
			...this.unusedWorkers
		])).forEach((worker) => {
			if (reason) this.loadRejects.get(worker)?.(reason);
			this.terminateWorker(worker);
		});
		this.unusedWorkers = [];
		this.pthreads = Object.create(null);
		if (recreatePool && !this._fatalError) this.preparePool();
	}
	addMessageEventListener(worker, onMessage) {
		let listeners = this.messageEvents.get(worker);
		if (!listeners) {
			listeners = /* @__PURE__ */ new Set();
			this.messageEvents.set(worker, listeners);
		}
		listeners.add(onMessage);
		return () => {
			listeners?.delete(onMessage);
		};
	}
	fireMessageEvent(worker, e) {
		const listeners = this.messageEvents.get(worker);
		if (!listeners) return;
		const err = this.printErr;
		listeners.forEach((listener) => {
			try {
				listener(e);
			} catch (e) {
				err(e.stack);
			}
		});
	}
};
const kIsProxy = Symbol("kIsProxy");
function createInstanceProxy(instance, memory) {
	if (instance[kIsProxy]) return instance;
	const originalExports = instance.exports;
	const createHandler = function(target) {
		const handlers = [
			"apply",
			"construct",
			"defineProperty",
			"deleteProperty",
			"get",
			"getOwnPropertyDescriptor",
			"getPrototypeOf",
			"has",
			"isExtensible",
			"ownKeys",
			"preventExtensions",
			"set",
			"setPrototypeOf"
		];
		const handler = {};
		for (let i = 0; i < handlers.length; i++) {
			const name = handlers[i];
			handler[name] = function() {
				const args = Array.prototype.slice.call(arguments, 1);
				args.unshift(target);
				return Reflect[name].apply(Reflect, args);
			};
		}
		return handler;
	};
	const handler = createHandler(originalExports);
	const _initialize = () => {};
	const _start = () => 0;
	handler.get = function(_target, p, receiver) {
		if (p === "memory") return (typeof memory === "function" ? memory() : memory) ?? Reflect.get(originalExports, p, receiver);
		if (p === "_initialize") return p in originalExports ? _initialize : void 0;
		if (p === "_start") return p in originalExports ? _start : void 0;
		return Reflect.get(originalExports, p, receiver);
	};
	handler.has = function(_target, p) {
		if (p === "memory") return true;
		return Reflect.has(originalExports, p);
	};
	const exportsProxy = new Proxy(Object.create(null), handler);
	return new Proxy(instance, { get(target, p, receiver) {
		if (p === "exports") return exportsProxy;
		if (p === kIsProxy) return true;
		return Reflect.get(target, p, receiver);
	} });
}
const patchedWasiInstances = /* @__PURE__ */ new WeakMap();
const THREAD_SPAWN_RESULT_SIZE = Int32Array.BYTES_PER_ELEMENT * 2;
const sharedArrayBufferByteLength = typeof SharedArrayBuffer === "function" ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, "byteLength").get : void 0;
function isConclusivelySharedArrayBuffer(buffer) {
	if (sharedArrayBufferByteLength === void 0) return false;
	try {
		sharedArrayBufferByteLength.call(buffer);
		return true;
	} catch (_) {
		return false;
	}
}
function getThreadSpawnResultView(memory, address, wasm64) {
	const offset = typeof address === "bigint" ? Number(address) : address >>> 0;
	let buffer = memory.buffer;
	if (offset + THREAD_SPAWN_RESULT_SIZE > buffer.byteLength && isConclusivelySharedArrayBuffer(buffer)) {
		if (wasm64) memory.grow(BigInt(0));
		else memory.grow(0);
		buffer = memory.buffer;
	}
	return new Int32Array(buffer, offset, 2);
}
var WASIThreads = class {
	constructor(options) {
		if (!options) throw new TypeError("WASIThreads(): options is not provided");
		if (!options.wasi) throw new TypeError("WASIThreads(): options.wasi is not provided");
		patchedWasiInstances.set(this, /* @__PURE__ */ new WeakSet());
		const wasi = options.wasi;
		patchWasiInstance(this, wasi);
		this.wasi = wasi;
		if ("childThread" in options) this.childThread = Boolean(options.childThread);
		else this.childThread = false;
		this.PThread = void 0;
		if ("threadManager" in options) {
			if (typeof options.threadManager === "function") this.PThread = options.threadManager();
			else this.PThread = options.threadManager;
		} else if (!this.childThread) {
			this.PThread = new ThreadManager(options);
			this.PThread.init();
		}
		let waitThreadStart = false;
		if ("waitThreadStart" in options) waitThreadStart = typeof options.waitThreadStart === "number" ? options.waitThreadStart : Boolean(options.waitThreadStart);
		const postMessage = getPostMessage(options);
		if (this.childThread && typeof postMessage !== "function") throw new TypeError("options.postMessage is not a function");
		this.postMessage = postMessage;
		const wasm64 = Boolean(options.wasm64);
		const threadSpawn = (startArg, errorOrTid) => {
			const EAGAIN = 6;
			const isNewABI = errorOrTid !== void 0;
			try {
				checkSharedWasmMemory(this.wasmMemory);
			} catch (err) {
				this.PThread?.printErr(err.stack);
				if (isNewABI) {
					const struct = getThreadSpawnResultView(this.wasmMemory, errorOrTid, wasm64);
					Atomics.store(struct, 0, 1);
					Atomics.store(struct, 1, EAGAIN);
					Atomics.notify(struct, 1);
					return 1;
				} else return -6;
			}
			if (!isNewABI) {
				const malloc = this.wasmInstance.exports.malloc;
				errorOrTid = wasm64 ? Number(malloc(BigInt(8))) : malloc(8) >>> 0;
				if (!errorOrTid) return -48;
			}
			const _free = this.wasmInstance.exports.free;
			const free = wasm64 ? (ptr) => {
				_free(BigInt(ptr));
			} : _free;
			const struct = getThreadSpawnResultView(this.wasmMemory, errorOrTid, wasm64);
			Atomics.store(struct, 0, 0);
			Atomics.store(struct, 1, 0);
			if (this.childThread) {
				postMessage(createMessage("spawn-thread", {
					startArg,
					errorOrTid
				}));
				Atomics.wait(struct, 1, 0);
				const isError = Atomics.load(struct, 0);
				const result = Atomics.load(struct, 1);
				if (isNewABI) return isError;
				free(errorOrTid);
				return isError ? -result : result;
			}
			const shouldWait = waitThreadStart || waitThreadStart === 0;
			let sab;
			if (shouldWait) {
				sab = new Int32Array(new SharedArrayBuffer(8208));
				Atomics.store(sab, 0, 0);
			}
			let worker;
			let tid;
			const PThread = this.PThread;
			try {
				worker = PThread.getNewWorker(sab);
				if (!worker) throw new Error("failed to get new worker");
				tid = PThread.markId(worker);
				if (ENVIRONMENT_IS_NODE) worker.unref();
				worker.postMessage(createMessage("start", {
					tid,
					arg: startArg,
					sab
				}));
				if (shouldWait) {
					if (typeof waitThreadStart === "number") {
						if (Atomics.wait(sab, 0, 0, waitThreadStart) === "timed-out") throw new Error("Spawning thread timed out. Please check if the worker is created successfully and if message is handled properly in the worker.");
					} else Atomics.wait(sab, 0, 0);
					if (Atomics.load(sab, 0) > 1) throw deserizeErrorFromBuffer(sab.buffer);
				}
			} catch (e) {
				if (worker !== void 0 && tid !== void 0) try {
					PThread.cleanThread(worker, tid, true);
				} catch (_) {}
				Atomics.store(struct, 0, 1);
				Atomics.store(struct, 1, EAGAIN);
				Atomics.notify(struct, 1);
				PThread?.printErr(e.stack);
				if (isNewABI) return 1;
				free(errorOrTid);
				return -6;
			}
			Atomics.store(struct, 0, 0);
			Atomics.store(struct, 1, tid);
			Atomics.notify(struct, 1);
			if (!shouldWait) worker.whenLoaded.catch((err) => {
				delete worker.whenLoaded;
				PThread.cleanThread(worker, tid, true);
				PThread.printErr("failed to load the worker of thread " + tid + ": " + (err && err.stack || err));
			});
			if (isNewABI) return 0;
			free(errorOrTid);
			return tid;
		};
		this.threadSpawn = threadSpawn;
		if (this.PThread) this.PThread.threadSpawn = threadSpawn;
	}
	getImportObject() {
		return { wasi: { "thread-spawn": this.threadSpawn } };
	}
	setup(wasmInstance, wasmModule, wasmMemory) {
		wasmMemory ??= wasmInstance.exports.memory;
		this.wasmInstance = wasmInstance;
		this.wasmMemory = wasmMemory;
		if (this.PThread) this.PThread.setup(wasmModule, wasmMemory);
	}
	preloadWorkers() {
		if (this.PThread) return this.PThread.preloadWorkers();
		return Promise.resolve([]);
	}
	initialize(instance, module, memory) {
		const exports = instance.exports;
		memory ??= exports.memory;
		if (this.childThread) instance = createInstanceProxy(instance, memory);
		this.setup(instance, module, memory);
		const wasi = this.wasi;
		if ("_start" in exports && typeof exports._start === "function") {
			if (this.childThread) {
				wasi.start(instance);
				try {
					const kStarted = getWasiSymbol(wasi, "kStarted");
					wasi[kStarted] = false;
				} catch (_) {}
			} else setupInstance(wasi, instance);
		} else wasi.initialize(instance);
		return instance;
	}
	start(instance, module, memory) {
		const exports = instance.exports;
		memory ??= exports.memory;
		if (this.childThread) instance = createInstanceProxy(instance, memory);
		this.setup(instance, module, memory);
		return {
			exitCode: this.wasi.start(instance),
			instance
		};
	}
	terminateAllThreads() {
		if (!this.childThread) this.PThread?.terminateAllThreads();
		else this.postMessage(createMessage("terminate-all-threads", {}));
	}
};
function patchWasiInstance(wasiThreads, wasi) {
	const patched = patchedWasiInstances.get(wasiThreads);
	if (patched.has(wasi)) return;
	const _this = wasiThreads;
	const wasiImport = wasi.wasiImport;
	if (wasiImport) {
		const proc_exit = wasiImport.proc_exit;
		wasiImport.proc_exit = function(code) {
			_this.terminateAllThreads();
			return proc_exit.call(this, code);
		};
	}
	if (!_this.childThread) {
		const start = wasi.start;
		if (typeof start === "function") wasi.start = function(instance) {
			try {
				return start.call(this, instance);
			} catch (err) {
				if (isTrapError(err)) _this.terminateAllThreads();
				throw err;
			}
		};
	}
	patched.add(wasi);
}
function getWasiSymbol(wasi, description) {
	const symbols = Object.getOwnPropertySymbols(wasi);
	const selectDescription = (description) => (s) => {
		if (s.description) return s.description === description;
		return s.toString() === `Symbol(${description})`;
	};
	if (Array.isArray(description)) return description.map((d) => symbols.filter(selectDescription(d))[0]);
	return symbols.filter(selectDescription(description))[0];
}
function setupInstance(wasi, instance) {
	const [kInstance, kSetMemory] = getWasiSymbol(wasi, ["kInstance", "kSetMemory"]);
	wasi[kInstance] = instance;
	wasi[kSetMemory](instance.exports.memory);
}
var ThreadMessageHandler = class {
	constructor(options) {
		const postMsg = getPostMessage(options);
		if (typeof postMsg !== "function") throw new TypeError("options.postMessage is not a function");
		this.postMessage = postMsg;
		this.onLoad = options?.onLoad;
		this.onError = typeof options?.onError === "function" ? options.onError : (error) => {
			throw error;
		};
		this.instance = void 0;
		this.messagesBeforeLoad = [];
	}
	instantiate(data) {
		if (typeof this.onLoad === "function") return this.onLoad(data);
		throw new Error("ThreadMessageHandler.prototype.instantiate is not implemented");
	}
	handle(e) {
		if (e?.data?.__emnapi__) {
			const type = e.data.__emnapi__.type;
			const payload = e.data.__emnapi__.payload;
			try {
				if (type === "load") this._load(payload);
				else if (type === "start") this.handleAfterLoad(e, () => {
					this._start(payload);
				});
			} catch (err) {
				const tid = type === "start" ? payload.tid : void 0;
				this.reportError(err, type, tid);
			}
		}
	}
	_load(payload) {
		if (this.instance !== void 0) return;
		let source;
		try {
			source = this.instantiate(payload);
		} catch (err) {
			this._loaded(err, null, payload);
			return;
		}
		const then = source && "then" in source ? source.then : void 0;
		if (typeof then === "function") then.call(source, (source) => {
			this._loaded(null, source, payload);
		}, (err) => {
			try {
				this._loaded(normalizeError(err), null, payload);
			} catch (loadError) {
				this.reportError(loadError, "load");
			}
		});
		else this._loaded(null, source, payload);
	}
	_start(payload) {
		const wasi_thread_start = this.instance.exports.wasi_thread_start;
		if (typeof wasi_thread_start !== "function") {
			const err = /* @__PURE__ */ new TypeError("wasi_thread_start is not exported");
			notifyPthreadCreateResult(payload.sab, 2, err);
			throw err;
		}
		const postMessage = this.postMessage;
		const tid = payload.tid;
		const startArg = payload.arg;
		notifyPthreadCreateResult(payload.sab, 1);
		try {
			wasi_thread_start(tid, startArg);
		} catch (err) {
			if (err !== "unwind") throw err;
			else return;
		}
		postMessage(createMessage("cleanup-thread", { tid }));
	}
	_loaded(err, source, payload) {
		if (err) {
			notifyPthreadCreateResult(payload.sab, 2, err);
			this._failQueuedStarts(err);
			throw err;
		}
		if (source == null) {
			const err = /* @__PURE__ */ new TypeError("onLoad should return an object");
			notifyPthreadCreateResult(payload.sab, 2, err);
			this._failQueuedStarts(err);
			throw err;
		}
		const instance = source.instance;
		if (!instance) {
			const err = /* @__PURE__ */ new TypeError("onLoad should return an object which includes \"instance\"");
			notifyPthreadCreateResult(payload.sab, 2, err);
			this._failQueuedStarts(err);
			throw err;
		}
		this.instance = instance;
		(0, this.postMessage)(createMessage("loaded", {}));
		const messages = this.messagesBeforeLoad;
		this.messagesBeforeLoad = [];
		for (let i = 0; i < messages.length; i++) {
			const data = messages[i];
			this.handle({ data });
		}
	}
	_failQueuedStarts(err) {
		this.messagesBeforeLoad = this.messagesBeforeLoad.filter((data) => {
			if (data?.__emnapi__?.type !== "start") return true;
			notifyPthreadCreateResult(data.__emnapi__.payload.sab, 2, err);
			return false;
		});
	}
	handleAfterLoad(e, f) {
		if (this.instance !== void 0) f.call(this, e);
		else this.messagesBeforeLoad.push(e.data);
	}
	beforeReportError(_error, _type, _tid) {}
	reportError(value, type, tid) {
		const error = normalizeError(value);
		this.beforeReportError(error, type, tid);
		const phase = type === "async-worker-init" ? "async-work" : type;
		const report = () => {
			try {
				this.postMessage(createMessage("thread-error", {
					error: serializeError(error),
					phase,
					tid
				}));
			} catch (_) {}
		};
		if (ENVIRONMENT_IS_NODE) {
			this.onError(error, type);
			report();
		} else {
			report();
			this.onError(error, type);
		}
	}
};
function notifyPthreadCreateResult(sab, result, error) {
	if (sab) {
		serializeErrorToBuffer(sab.buffer, result, error);
		Atomics.notify(sab, 0);
	}
}
// ../../../node_modules/.store/@emnapi-core-npm-2.0.0-beta.6-8c7a163a91/package/dist/emnapi-core.js
var emnapi_core_exports = /* @__PURE__ */ __exportAll({
	MessageHandler: () => MessageHandler$1,
	ThreadManager: () => ThreadManager,
	ThreadMessageHandler: () => ThreadMessageHandler,
	WASIThreads: () => WASIThreads,
	createAddonModule: () => createAddonModule,
	createInstanceProxy: () => createInstanceProxy,
	createNapiModule: () => createNapiModule,
	instantiateAddon: () => instantiateAddon,
	instantiateAddonSync: () => instantiateAddonSync,
	instantiateNapiModule: () => instantiateNapiModule$1,
	instantiateNapiModuleSync: () => instantiateNapiModuleSync$1,
	isSharedArrayBuffer: () => isSharedArrayBuffer,
	isTrapError: () => isTrapError,
	loadAddon: () => loadAddon,
	loadAddonSync: () => loadAddonSync,
	loadNapiModule: () => loadNapiModule,
	loadNapiModuleSync: () => loadNapiModuleSync,
	version: () => version$1
});
const _WebAssembly$1 = typeof WebAssembly !== "undefined" ? WebAssembly : typeof WXWebAssembly !== "undefined" ? WXWebAssembly : void 0;
const arrayBufferByteLengthGetter = typeof ArrayBuffer === "function" && ArrayBuffer.prototype != null ? Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength")?.get : void 0;
const wasmMemoryBufferGetter = typeof _WebAssembly$1 === "object" && _WebAssembly$1 !== null && typeof _WebAssembly$1.Memory === "function" && _WebAssembly$1.Memory.prototype != null ? Object.getOwnPropertyDescriptor(_WebAssembly$1.Memory.prototype, "buffer")?.get : void 0;
const wasmTableLengthGetter = typeof _WebAssembly$1 === "object" && _WebAssembly$1 !== null && typeof _WebAssembly$1.Table === "function" && _WebAssembly$1.Table.prototype != null ? Object.getOwnPropertyDescriptor(_WebAssembly$1.Table.prototype, "length")?.get : void 0;
function isArrayBuffer(value) {
	if (typeof value !== "object" || value === null) return false;
	if (arrayBufferByteLengthGetter !== void 0) try {
		arrayBufferByteLengthGetter.call(value);
		return true;
	} catch (_) {
		return false;
	}
	return typeof ArrayBuffer === "function" && value instanceof ArrayBuffer;
}
function isWebAssemblyModule$1(value) {
	if (typeof value !== "object" || value === null || typeof _WebAssembly$1 !== "object" || _WebAssembly$1 === null) return false;
	if (typeof _WebAssembly$1.Module === "function") {
		if (typeof _WebAssembly$1.Module.imports === "function") try {
			_WebAssembly$1.Module.imports(value);
			return true;
		} catch (_) {
			return false;
		}
		return value instanceof _WebAssembly$1.Module;
	}
	return false;
}
function isWebAssemblyMemory(value) {
	if (typeof value !== "object" || value === null || typeof _WebAssembly$1 !== "object" || _WebAssembly$1 === null) return false;
	if (wasmMemoryBufferGetter !== void 0) try {
		wasmMemoryBufferGetter.call(value);
		return true;
	} catch (_) {
		return false;
	}
	return typeof _WebAssembly$1.Memory === "function" && value instanceof _WebAssembly$1.Memory;
}
function isWebAssemblyTable(value) {
	if (typeof value !== "object" || value === null || typeof _WebAssembly$1 !== "object" || _WebAssembly$1 === null) return false;
	if (wasmTableLengthGetter !== void 0) try {
		wasmTableLengthGetter.call(value);
		return true;
	} catch (_) {
		return false;
	}
	return typeof _WebAssembly$1.Table === "function" && value instanceof _WebAssembly$1.Table;
}
function validateImports(imports) {
	if (imports && typeof imports !== "object") throw new TypeError("imports must be an object or undefined");
	return true;
}
function load(wasmInput, imports) {
	if (!wasmInput) throw new TypeError("Invalid wasm source");
	validateImports(imports);
	imports = imports ?? {};
	try {
		const then = typeof wasmInput === "object" && wasmInput !== null && "then" in wasmInput ? wasmInput.then : void 0;
		if (typeof then === "function") return then.call(wasmInput, (input) => load(input, imports));
	} catch (_) {}
	if (isArrayBuffer(wasmInput) || ArrayBuffer.isView(wasmInput)) return _WebAssembly$1.instantiate(wasmInput, imports);
	if (isWebAssemblyModule$1(wasmInput)) return _WebAssembly$1.instantiate(wasmInput, imports).then((instance) => {
		return {
			instance,
			module: wasmInput
		};
	});
	if (typeof Response !== "undefined" && wasmInput instanceof Response) return wasmInput.arrayBuffer().then((buffer) => {
		return _WebAssembly$1.instantiate(buffer, imports);
	});
	const inputIsString = typeof wasmInput === "string";
	if (inputIsString || typeof URL !== "undefined" && wasmInput instanceof URL) {
		if (inputIsString && typeof wx !== "undefined" && typeof __wxConfig !== "undefined") return _WebAssembly$1.instantiate(wasmInput, imports);
		if (typeof fetch !== "function") throw new TypeError("wasm source can not be a string or URL in this environment");
		if (typeof _WebAssembly$1.instantiateStreaming === "function") try {
			return _WebAssembly$1.instantiateStreaming(fetch(wasmInput), imports).catch(() => {
				return load(fetch(wasmInput), imports);
			});
		} catch (_) {
			return load(fetch(wasmInput), imports);
		}
		else return load(fetch(wasmInput), imports);
	}
	throw new TypeError("Invalid wasm source");
}
function loadSync(wasmInput, imports) {
	if (!wasmInput) throw new TypeError("Invalid wasm source");
	validateImports(imports);
	imports = imports ?? {};
	let module;
	if (isArrayBuffer(wasmInput) || ArrayBuffer.isView(wasmInput)) module = new _WebAssembly$1.Module(wasmInput);
	else if (isWebAssemblyModule$1(wasmInput)) module = wasmInput;
	else throw new TypeError("Invalid wasm source");
	return {
		instance: new _WebAssembly$1.Instance(module, imports),
		module
	};
}
function createAddonModule(options) {
	return (function() {
		function uleb128EncodeWithLen(arr) {
			const n = arr.length;
			return [
				n % 128 | 128,
				n >> 7,
				...arr
			];
		}
		function sigToWasmTypes(sig) {
			const typeNames = {
				i: "i32",
				j: "i64",
				f: "f32",
				d: "f64",
				e: "externref",
				p: "i32"
			};
			const type = {
				parameters: [],
				results: sig[0] === "v" ? [] : [typeNames[sig[0]]]
			};
			for (let i = 1; i < sig.length; ++i) type.parameters.push(typeNames[sig[i]]);
			return type;
		}
		const wasmTypeCodes = (function() {
			return {
				i: 127,
				p: 127,
				j: 126,
				f: 125,
				d: 124,
				e: 111
			};
		})();
		function generateTypePack(types) {
			return uleb128EncodeWithLen(Array.from(types, (type) => {
				return wasmTypeCodes[type];
			}));
		}
		function convertJsFunctionToWasm(func, sig) {
			if (_WebAssembly$1.Function) return new _WebAssembly$1.Function(sigToWasmTypes(sig), func);
			const bytes = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, ...uleb128EncodeWithLen([
				1,
				96,
				...generateTypePack(sig.slice(1)),
				...generateTypePack(sig[0] === "v" ? "" : sig[0])
			]), 2, 7, 1, 1, 101, 1, 102, 0, 0, 7, 5, 1, 1, 102, 0, 0);
			const module = new _WebAssembly$1.Module(bytes);
			return new _WebAssembly$1.Instance(module, { e: { f: func } }).exports["f"];
		}
		const freeTableIndexes = [];
		let functionsInTableMap;
		function getEmptyTableSlot() {
			if (freeTableIndexes.length) return freeTableIndexes.pop();
			try {
				return wasmTable.grow(1);
			} catch (err) {
				if (!(err instanceof RangeError)) throw err;
				throw new Error("Unable to grow wasm table. Specify `--growable-table` for wasm-ld.");
			}
		}
		function updateTableMap(offset, count) {
			if (functionsInTableMap) for (let i = offset; i < offset + count; i++) {
				const item = getWasmTableEntry(i);
				if (item) functionsInTableMap.set(item, i);
			}
		}
		function getFunctionAddress(func) {
			if (!functionsInTableMap) {
				functionsInTableMap = /* @__PURE__ */ new WeakMap();
				let count = wasmTable.length;
				count >>>= 0;
				updateTableMap(0, count);
			}
			return functionsInTableMap.get(func) || 0;
		}
		/**
		* Add a function to the table.
		* 'sig' parameter is required if the function being added is a JS function.
		*/
		function addFunction(func, sig) {
			let rtn = getFunctionAddress(func);
			if (rtn) return rtn;
			const ret = getEmptyTableSlot();
			try {
				setWasmTableEntry(ret, func);
			} catch (err) {
				if (!(err instanceof TypeError)) throw err;
				if (!sig) throw new Error("Missing signature argument to addFunction: " + func);
				setWasmTableEntry(ret, convertJsFunctionToWasm(func, sig));
			}
			functionsInTableMap.set(func, ret);
			return ret;
		}
		function removeFunction(index) {
			if (!functionsInTableMap) return;
			functionsInTableMap.delete(getWasmTableEntry(index));
			setWasmTableEntry(index, null);
			freeTableIndexes.push(index);
		}
		var ENVIRONMENT_IS_NODE = typeof process === "object" && process !== null && typeof process.versions === "object" && process.versions !== null && typeof process.versions.node === "string";
		var ENVIRONMENT_IS_PTHREAD = Boolean(options.childThread);
		var waitThreadStart = typeof options.waitThreadStart === "number" ? options.waitThreadStart : Boolean(options.waitThreadStart);
		var wasmInstance;
		var wasmModule;
		var wasmMemory;
		var HEAP_DATA_VIEW;
		function GET_HEAP_DATA_VIEW() {
			const buffer = wasmMemory.buffer;
			return HEAP_DATA_VIEW !== void 0 && HEAP_DATA_VIEW.buffer === buffer ? HEAP_DATA_VIEW : HEAP_DATA_VIEW = new DataView(buffer);
		}
		var wasmTable;
		var _malloc;
		var _free;
		var _emnapi_create_env;
		var _emnapi_delete_env;
		function abort(msg) {
			if (typeof _WebAssembly$1.RuntimeError === "function") throw new _WebAssembly$1.RuntimeError(msg);
			throw Error(msg);
		}
		function runtimeKeepalivePush() {}
		function runtimeKeepalivePop() {}
		function getWasmTableEntry(index) {
			return wasmTable.get(index);
		}
		function setWasmTableEntry(index, func) {
			wasmTable.set(index, func);
		}
		function setLastError(env, error_code, engine_error_code, engine_reserved) {
			env >>>= 0;
			env -= 8;
			engine_reserved >>>= 0;
			GET_HEAP_DATA_VIEW().setInt32(env + 40, error_code, true);
			GET_HEAP_DATA_VIEW().setUint32(env + 36, engine_error_code, true);
			GET_HEAP_DATA_VIEW().setUint32(env + 32, engine_reserved, true);
			return error_code;
		}
		var addonModule = {
			imports: {
				env: {},
				napi: {},
				emnapi: {}
			},
			exports: {},
			emnapi: {},
			loaded: false,
			filename: "",
			childThread: ENVIRONMENT_IS_PTHREAD,
			initWorker: void 0,
			waitThreadStart,
			PThread: void 0,
			init(options) {
				if (addonModule.loaded) return addonModule.exports;
				if (!options) throw new TypeError("Invalid napi init options");
				const instance = options.instance;
				if (!instance?.exports) throw new TypeError("Invalid wasm instance");
				wasmInstance = instance;
				const exports = instance.exports;
				const module = options.module;
				const memory = options.memory || exports.memory;
				const table = options.table || exports.__indirect_function_table;
				if (!isWebAssemblyModule$1(module)) throw new TypeError("Invalid wasm module");
				if (!isWebAssemblyMemory(memory)) throw new TypeError("Invalid wasm memory");
				if (!isWebAssemblyTable(table)) throw new TypeError("Invalid wasm table");
				wasmModule = module;
				wasmMemory = memory;
				wasmTable = table;
				if (typeof exports.malloc !== "function") throw new TypeError("malloc is not exported");
				if (typeof exports.free !== "function") throw new TypeError("free is not exported");
				_malloc = exports.malloc;
				_free = exports.free;
				_emnapi_create_env = exports.emnapi_create_env;
				_emnapi_delete_env = exports.emnapi_delete_env;
				if (!addonModule.childThread) {
					const NODE_MODULE_VERSION = 137;
					const nodeRegisterModuleSymbol = `node_register_module_v${NODE_MODULE_VERSION}`;
					if (typeof instance.exports[nodeRegisterModuleSymbol] === "function") {
						const scope = emnapiCtx.isolate.openScope();
						const malloc = instance.exports.malloc;
						const free = instance.exports.free;
						let exportsSlot = 0;
						let moduleSlot = 0;
						try {
							const exports = addonModule.exports;
							const exportsHandle = scope.add(exports);
							const moduleHandle = scope.add(addonModule);
							const size = 4;
							exportsSlot = malloc(size);
							moduleSlot = malloc(size);
							exportsSlot >>>= 0;
							moduleSlot >>>= 0;
							try {
								if (!exportsSlot || !moduleSlot) throw new Error("Failed to allocate V8 local handle slots");
								GET_HEAP_DATA_VIEW().setUint32(exportsSlot, exportsHandle, true);
								GET_HEAP_DATA_VIEW().setUint32(moduleSlot, moduleHandle, true);
								instance.exports[nodeRegisterModuleSymbol](exportsSlot, moduleSlot, 5);
							} finally {
								if (moduleSlot) free(moduleSlot);
								if (exportsSlot) free(exportsSlot);
							}
						} catch (err) {
							if (err !== "unwind") throw err;
						} finally {
							emnapiCtx.isolate.closeScope(scope);
						}
						addonModule.loaded = true;
						delete addonModule.envObject;
						return addonModule.exports;
					}
					const find = Object.keys(instance.exports).filter((k) => k.startsWith("node_register_module_v"));
					if (find.length > 0) throw new Error(`The module${addonModule.filename ? ` '${addonModule.filename}'` : ""}
    was compiled against a different Node.js version using
    NODE_MODULE_VERSION ${find[0].slice(22)}. This version of Node.js requires
    NODE_MODULE_VERSION ${NODE_MODULE_VERSION}.`);
					let moduleApiVersion = 8;
					const node_api_module_get_api_version_v1 = instance.exports.node_api_module_get_api_version_v1;
					if (typeof node_api_module_get_api_version_v1 === "function") moduleApiVersion = node_api_module_get_api_version_v1();
					const envObject = addonModule.envObject || (() => {
						const envObject = addonModule.envObject = emnapiEnv = emnapiCtx.createEnv(addonModule.filename, moduleApiVersion, {
							address: () => {
								let address = _emnapi_create_env();
								address >>>= 0;
								if (!address) throw new Error("Failed to create env");
								address += 8;
								return address;
							},
							deleteEnv: (ptr) => {
								_emnapi_delete_env(ptr - 8);
							},
							setLastError,
							makeDynCall_vppp: (cb) => wasmTable.get(cb),
							makeDynCall_vp: (cb) => wasmTable.get(cb),
							abort
						}, emnapiNodeBinding);
						let address = envObject.address;
						GET_HEAP_DATA_VIEW().setUint32(address - 8 + 24, envObject.id, true);
						return envObject;
					})();
					const scope = emnapiCtx.openScope(envObject);
					try {
						envObject.callIntoModule((_envObject) => {
							const exports = addonModule.exports;
							const env = envObject.address;
							const exportsHandle = scope.add(exports);
							const napiValue = (0, instance.exports.napi_register_wasm_v1)(env, exportsHandle);
							addonModule.exports = !napiValue ? exports : emnapiCtx.jsValueFromNapiValue(napiValue);
						});
					} catch (e) {
						if (e !== "unwind") throw e;
					} finally {
						emnapiCtx.closeScope(envObject, scope);
					}
					addonModule.loaded = true;
					delete addonModule.envObject;
					return addonModule.exports;
				}
			}
		};
		var emnapiCtx;
		var emnapiEnv;
		var emnapiNodeBinding;
		var onCreateWorker = void 0;
		var out;
		var err;
		if (!ENVIRONMENT_IS_PTHREAD) {
			const context = options.context;
			if (typeof context !== "object" || context === null) throw new TypeError("Invalid `options.context`. Use `import { getDefaultContext } from '@emnapi/runtime'`");
			emnapiCtx = context;
		} else {
			emnapiCtx = options?.context;
			const postMsg = typeof options.postMessage === "function" ? options.postMessage : typeof postMessage === "function" ? postMessage : void 0;
			if (typeof postMsg !== "function") throw new TypeError("No postMessage found");
			addonModule.postMessage = postMsg;
		}
		if (typeof options.filename === "string") addonModule.filename = options.filename;
		if (typeof options.onCreateWorker === "function") onCreateWorker = options.onCreateWorker;
		if (typeof options.print === "function") out = options.print;
		else out = console.log.bind(console);
		if (typeof options.printErr === "function") err = options.printErr;
		else err = console.warn.bind(console);
		if ("nodeBinding" in options) {
			const nodeBinding = options.nodeBinding;
			if (typeof nodeBinding !== "object" || nodeBinding === null) throw new TypeError("Invalid `options.nodeBinding`. Use @emnapi/node-binding package");
			emnapiNodeBinding = nodeBinding;
		}
		var emnapiAsyncWorkPoolSize = 0;
		if ("asyncWorkPoolSize" in options) {
			if (typeof options.asyncWorkPoolSize !== "number") throw new TypeError("options.asyncWorkPoolSize must be a integer");
			emnapiAsyncWorkPoolSize = options.asyncWorkPoolSize >> 0;
			if (emnapiAsyncWorkPoolSize > 1024) emnapiAsyncWorkPoolSize = 1024;
			else if (emnapiAsyncWorkPoolSize < -1024) emnapiAsyncWorkPoolSize = -1024;
		}
		var singleThreadAsyncWork = ENVIRONMENT_IS_PTHREAD ? false : emnapiAsyncWorkPoolSize <= 0;
		function _emnapi_async_work_pool_size() {
			return Math.abs(emnapiAsyncWorkPoolSize);
		}
		addonModule.imports.env._emnapi_async_work_pool_size = _emnapi_async_work_pool_size;
		function emnapiAddSendListener(worker) {
			if (!worker) return false;
			if (worker._emnapiSendListener) return true;
			const handler = function(e) {
				const __emnapi__ = (ENVIRONMENT_IS_NODE ? e : e.data).__emnapi__;
				if (__emnapi__ && __emnapi__.type === "async-send") {
					if (ENVIRONMENT_IS_PTHREAD) (0, addonModule.postMessage)({ __emnapi__ });
					else {
						if (emnapiCtx?.isAborted?.()) return;
						const { type, callback, data } = __emnapi__.payload;
						const call = () => {
							if (emnapiCtx?.isAborted?.()) return;
							wasmTable.get(callback)(data);
						};
						switch (type) {
							case 0:
								if (typeof emnapiCtx.scheduleImmediate === "function") emnapiCtx.scheduleImmediate(call);
								else emnapiCtx.features.setImmediate(call);
								break;
							case 1: if (typeof emnapiCtx.scheduleMicrotask === "function") emnapiCtx.scheduleMicrotask(call);
							else Promise.resolve().then(call);
						}
					}
				}
			};
			const dispose = function() {
				if (ENVIRONMENT_IS_NODE) worker.off("message", handler);
				else worker.removeEventListener("message", handler, false);
				delete worker._emnapiSendListener;
			};
			worker._emnapiSendListener = {
				handler,
				dispose
			};
			if (ENVIRONMENT_IS_NODE) worker.on("message", handler);
			else worker.addEventListener("message", handler, false);
			return true;
		}
		addonModule.emnapi.addSendListener = emnapiAddSendListener;
		var PThread = new ThreadManager(ENVIRONMENT_IS_PTHREAD ? {
			printErr: err,
			childThread: true
		} : {
			printErr: err,
			beforeLoad: (worker) => {
				emnapiAddSendListener(worker);
			},
			reuseWorker: options.reuseWorker,
			onCreateWorker
		});
		addonModule.PThread = PThread;
		var initMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			ENVIRONMENT_IS_NODE,
			ENVIRONMENT_IS_PTHREAD,
			GET_HEAP_DATA_VIEW,
			get HEAP_DATA_VIEW() {
				return HEAP_DATA_VIEW;
			},
			PThread,
			_emnapi_async_work_pool_size,
			get _emnapi_create_env() {
				return _emnapi_create_env;
			},
			get _emnapi_delete_env() {
				return _emnapi_delete_env;
			},
			get _free() {
				return _free;
			},
			get _malloc() {
				return _malloc;
			},
			abort,
			addFunction,
			addonModule,
			get emnapiAsyncWorkPoolSize() {
				return emnapiAsyncWorkPoolSize;
			},
			get emnapiCtx() {
				return emnapiCtx;
			},
			get emnapiEnv() {
				return emnapiEnv;
			},
			get emnapiNodeBinding() {
				return emnapiNodeBinding;
			},
			get err() {
				return err;
			},
			getWasmTableEntry,
			get onCreateWorker() {
				return onCreateWorker;
			},
			get out() {
				return out;
			},
			removeFunction,
			runtimeKeepalivePop,
			runtimeKeepalivePush,
			setWasmTableEntry,
			singleThreadAsyncWork,
			waitThreadStart,
			get wasmInstance() {
				return wasmInstance;
			},
			get wasmMemory() {
				return wasmMemory;
			},
			get wasmModule() {
				return wasmModule;
			},
			get wasmTable() {
				return wasmTable;
			}
		});
		/** @__sig p */
		function _emnapi_get_node_api_js_vtable() {
			return 0;
		}
		/** @__sig p */
		function _emnapi_get_node_api_module_vtable() {
			return 0;
		}
		/**
		* @__sig vppp
		*/
		function _emnapi_get_node_version(major, minor, patch) {
			major >>>= 0;
			minor >>>= 0;
			patch >>>= 0;
			const versions = typeof process === "object" && process !== null && typeof process.versions === "object" && process.versions !== null && typeof process.versions.node === "string" ? process.versions.node.split(".").map((n) => Number(n)) : [
				0,
				0,
				0
			];
			GET_HEAP_DATA_VIEW().setUint32(major, versions[0], true);
			GET_HEAP_DATA_VIEW().setUint32(minor, versions[1], true);
			GET_HEAP_DATA_VIEW().setUint32(patch, versions[2], true);
		}
		/**
		* @__sig v
		* @__deps $runtimeKeepalivePush
		*/
		function _emnapi_runtime_keepalive_push() {}
		/**
		* @__sig v
		* @__deps $runtimeKeepalivePop
		*/
		function _emnapi_runtime_keepalive_pop() {}
		/**
		* @__sig vpp
		*/
		function _emnapi_set_immediate(callback, data) {
			const call = () => {
				if (emnapiCtx?.isAborted?.()) return;
				wasmTable.get(callback)(data);
			};
			if (typeof emnapiCtx.scheduleImmediate === "function") emnapiCtx.scheduleImmediate(call);
			else emnapiCtx.features.setImmediate(call);
		}
		/**
		* @__sig vpp
		*/
		function _emnapi_next_tick(callback, data) {
			const call = () => {
				if (emnapiCtx?.isAborted?.()) return;
				wasmTable.get(callback)(data);
			};
			if (typeof emnapiCtx.scheduleMicrotask === "function") emnapiCtx.scheduleMicrotask(call);
			else Promise.resolve().then(call);
		}
		/**
		* @__sig vipppi
		*/
		function _emnapi_callback_into_module(forceUncaught, env, callback, data, close_scope_if_throw) {
			const envObject = emnapiEnv;
			const scope = emnapiCtx.openScope(envObject);
			try {
				envObject.callbackIntoModule(Boolean(forceUncaught), () => {
					wasmTable.get(callback)(env, data);
				});
			} catch (err) {
				emnapiCtx.closeScope(envObject, scope);
				if (close_scope_if_throw) emnapiCtx.closeScope(envObject);
				throw err;
			}
			emnapiCtx.closeScope(envObject, scope);
		}
		/**
		* @__sig vipppp
		*/
		function _emnapi_call_finalizer(forceUncaught, env, callback, data, hint) {
			const envObject = emnapiEnv;
			callback >>>= 0;
			envObject.callFinalizerInternal(forceUncaught, callback, data, hint);
		}
		/**
		* @__sig v
		*/
		function _emnapi_ctx_increase_waiting_request_counter() {
			emnapiCtx.increaseWaitingRequestCounter();
		}
		/**
		* @__sig v
		*/
		function _emnapi_ctx_decrease_waiting_request_counter() {
			emnapiCtx.decreaseWaitingRequestCounter();
		}
		/**
		* @__sig i
		*/
		function _emnapi_is_main_runtime_thread() {
			return ENVIRONMENT_IS_PTHREAD ? 0 : 1;
		}
		/**
		* @__sig i
		*/
		function _emnapi_is_main_browser_thread() {
			return typeof window !== "undefined" && typeof document !== "undefined" && !ENVIRONMENT_IS_NODE ? 1 : 0;
		}
		/**
		* @__sig v
		*/
		function _emnapi_unwind() {
			throw "unwind";
		}
		/**
		* @__sig d
		*/
		function _emnapi_get_now() {
			return performance.timeOrigin + performance.now();
		}
		function $emnapiSetValueI64(result, numberValue) {
			let tempDouble;
			const tempI64 = [numberValue >>> 0, (tempDouble = numberValue, +Math.abs(tempDouble) >= 1 ? tempDouble > 0 ? (Math.min(+Math.floor(tempDouble / 4294967296), 0xffffffff) | 0) >>> 0 : ~~+Math.ceil((tempDouble - +(~~tempDouble >>> 0)) / 4294967296) >>> 0 : 0)];
			GET_HEAP_DATA_VIEW().setInt32(result, tempI64[0], true);
			GET_HEAP_DATA_VIEW().setInt32(result + 4, tempI64[1], true);
		}
		/**
		* @__deps $emnapiCtx
		* @__sig p
		*/
		function _emnapi_open_handle_scope() {
			return emnapiCtx.isolate.openScope().id;
		}
		/**
		* @__deps $emnapiCtx
		* @__sig vp
		*/
		function _emnapi_close_handle_scope(_scope) {
			return emnapiCtx.isolate.closeScope();
		}
		var utilMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			$emnapiSetValueI64,
			_emnapi_call_finalizer,
			_emnapi_callback_into_module,
			_emnapi_close_handle_scope,
			_emnapi_ctx_decrease_waiting_request_counter,
			_emnapi_ctx_increase_waiting_request_counter,
			_emnapi_get_node_api_js_vtable,
			_emnapi_get_node_api_module_vtable,
			_emnapi_get_node_version,
			_emnapi_get_now,
			_emnapi_is_main_browser_thread,
			_emnapi_is_main_runtime_thread,
			_emnapi_next_tick,
			_emnapi_open_handle_scope,
			_emnapi_runtime_keepalive_pop,
			_emnapi_runtime_keepalive_push,
			_emnapi_set_immediate,
			_emnapi_unwind
		});
		function emnapiGetWorkerByPthreadPtr(pthreadPtr) {
			const tid = new DataView(wasmMemory.buffer).getInt32(pthreadPtr + 20, true);
			return PThread.pthreads[tid];
		}
		/** @__sig vp */
		function _emnapi_worker_ref(pthreadPtr) {
			if (ENVIRONMENT_IS_PTHREAD) return;
			pthreadPtr >>>= 0;
			const worker = emnapiGetWorkerByPthreadPtr(pthreadPtr);
			if (worker && typeof worker.ref === "function") worker.ref();
		}
		/** @__sig vp */
		function _emnapi_worker_unref(pthreadPtr) {
			if (ENVIRONMENT_IS_PTHREAD) return;
			pthreadPtr >>>= 0;
			const worker = emnapiGetWorkerByPthreadPtr(pthreadPtr);
			if (worker && typeof worker.unref === "function") worker.unref();
		}
		/** @__sig vipp */
		function _emnapi_async_send_js(type, callback, data) {
			if (ENVIRONMENT_IS_PTHREAD) (0, addonModule.postMessage)({ __emnapi__: {
				type: "async-send",
				payload: {
					type,
					callback,
					data
				}
			} });
			else switch (type) {
				case 0:
					_emnapi_set_immediate(callback, data);
					break;
				case 1: _emnapi_next_tick(callback, data);
			}
		}
		var uvThreadpoolReadyResolve;
		var uvThreadpoolReady = new Promise((resolve) => {
			uvThreadpoolReadyResolve = function() {
				uvThreadpoolReady.ready = true;
				resolve();
			};
		});
		uvThreadpoolReady.ready = false;
		/** @__sig vppi */
		function _emnapi_after_uvthreadpool_ready(callback, q, type) {
			if (uvThreadpoolReady.ready) {
				if (emnapiCtx?.isAborted?.()) return;
				wasmTable.get(callback)(q, type);
			} else uvThreadpoolReady.then(() => {
				if (emnapiCtx?.isAborted?.()) return;
				wasmTable.get(callback)(q, type);
			});
		}
		/** @__sig vpi */
		function _emnapi_tell_js_uvthreadpool(threads, size) {
			const p = [];
			for (let i = 0; i < size; i++) {
				const worker = emnapiGetWorkerByPthreadPtr(GET_HEAP_DATA_VIEW().getUint32(threads + i * 4, true));
				p.push(new Promise((resolve) => {
					const handler = function(e) {
						const __emnapi__ = (ENVIRONMENT_IS_NODE ? e : e.data).__emnapi__;
						if (__emnapi__ && __emnapi__.type === "async-thread-ready") {
							resolve();
							if (worker && typeof worker.unref === "function") worker.unref();
							if (ENVIRONMENT_IS_NODE) worker.off("message", handler);
							else worker.removeEventListener("message", handler);
						}
					};
					if (ENVIRONMENT_IS_NODE) worker.on("message", handler);
					else worker.addEventListener("message", handler);
				}));
			}
			Promise.all(p).then(uvThreadpoolReadyResolve);
		}
		/** @__sig v */
		function _emnapi_emit_async_thread_ready() {
			if (!ENVIRONMENT_IS_PTHREAD) return;
			(0, addonModule.postMessage)({ __emnapi__: {
				type: "async-thread-ready",
				payload: {}
			} });
		}
		var asyncMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			_emnapi_after_uvthreadpool_ready,
			_emnapi_async_send_js,
			_emnapi_emit_async_thread_ready,
			_emnapi_tell_js_uvthreadpool,
			_emnapi_worker_ref,
			_emnapi_worker_unref
		});
		/** @__sig ipjp */
		function napi_adjust_external_memory(env, change_in_bytes, adjusted_value) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!adjusted_value) return envObject.setLastError(1);
			let adjusted_memory = emnapiCtx.adjustAmountOfExternalAllocatedMemory(change_in_bytes);
			adjusted_value >>>= 0;
			if (emnapiCtx.features.BigInt) GET_HEAP_DATA_VIEW().setBigInt64(adjusted_value, BigInt(adjusted_memory), true);
			else $emnapiSetValueI64(adjusted_value, Number(adjusted_memory));
			return envObject.clearLastError();
		}
		var memoryMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_adjust_external_memory
		});
		/**
		* @__deps malloc
		* @__deps free
		* @__postset
		* ```
		* emnapiExternalMemory.init();
		* ```
		*/
		const emnapiExternalMemory = {
			registry: typeof FinalizationRegistry === "function" ? new FinalizationRegistry(function(_pointer) {
				if (emnapiCtx?.isAborted?.()) return;
				_free(_pointer);
			}) : void 0,
			table: /* @__PURE__ */ new WeakMap(),
			backingStoreTable: /* @__PURE__ */ new Map(),
			wasmMemoryViewTable: /* @__PURE__ */ new WeakMap(),
			cachedMemoryBuffer: void 0,
			cachedHEAPU8: void 0,
			intrinsics: void 0,
			init: function() {
				emnapiExternalMemory.registry = typeof FinalizationRegistry === "function" ? new FinalizationRegistry(function(_pointer) {
					if (emnapiCtx?.isAborted?.()) return;
					_free(_pointer);
				}) : void 0;
				emnapiExternalMemory.table = /* @__PURE__ */ new WeakMap();
				emnapiExternalMemory.backingStoreTable = /* @__PURE__ */ new Map();
				emnapiExternalMemory.wasmMemoryViewTable = /* @__PURE__ */ new WeakMap();
				emnapiExternalMemory.cachedMemoryBuffer = void 0;
				emnapiExternalMemory.cachedHEAPU8 = void 0;
				const arrayBufferTransfer = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "transfer")?.value;
				const sharedArrayBufferByteLength = typeof SharedArrayBuffer === "function" ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, "byteLength")?.get : void 0;
				const sharedArrayBufferMaxByteLength = typeof SharedArrayBuffer === "function" ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, "maxByteLength")?.get : void 0;
				emnapiExternalMemory.intrinsics = {
					isView: ArrayBuffer.isView,
					typedArray: {
						buffer: Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), "buffer").get,
						byteOffset: Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), "byteOffset").get,
						length: Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), "length").get,
						tag: Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag).get
					},
					dataView: {
						buffer: Object.getOwnPropertyDescriptor(DataView.prototype, "buffer").get,
						byteOffset: Object.getOwnPropertyDescriptor(DataView.prototype, "byteOffset").get,
						byteLength: Object.getOwnPropertyDescriptor(DataView.prototype, "byteLength").get
					},
					arrayBuffer: {
						byteLength: Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength").get,
						maxByteLength: Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "maxByteLength")?.get,
						transfer: typeof arrayBufferTransfer === "function" ? arrayBufferTransfer : void 0
					},
					sharedArrayBuffer: sharedArrayBufferByteLength !== void 0 ? {
						byteLength: sharedArrayBufferByteLength,
						maxByteLength: sharedArrayBufferMaxByteLength
					} : void 0,
					ctors: {
						Int8Array,
						Uint8Array,
						Uint8ClampedArray,
						Int16Array,
						Uint16Array,
						Int32Array,
						Uint32Array,
						Float16Array: typeof Float16Array === "function" ? Float16Array : void 0,
						Float32Array,
						Float64Array,
						BigInt64Array,
						BigUint64Array
					},
					bufferFrom: void 0
				};
			},
			getHEAPU8: function() {
				const buffer = wasmMemory.buffer;
				if (buffer !== emnapiExternalMemory.cachedMemoryBuffer || emnapiExternalMemory.cachedHEAPU8?.byteLength !== buffer.byteLength) {
					emnapiExternalMemory.cachedMemoryBuffer = buffer;
					emnapiExternalMemory.cachedHEAPU8 = new Uint8Array(buffer);
				}
				return emnapiExternalMemory.cachedHEAPU8;
			},
			isArrayBuffer: function(value) {
				if (typeof value !== "object" || value === null) return false;
				try {
					emnapiExternalMemory.intrinsics.arrayBuffer.byteLength.call(value);
					return true;
				} catch (_) {
					return false;
				}
			},
			isSharedArrayBuffer(value) {
				const sharedArrayBuffer = emnapiExternalMemory.intrinsics.sharedArrayBuffer;
				if (sharedArrayBuffer !== void 0) {
					if (typeof SharedArrayBuffer === "function" && value instanceof SharedArrayBuffer) return true;
					try {
						sharedArrayBuffer.byteLength.call(value);
						return true;
					} catch (_) {
						return false;
					}
				}
				if (ArrayBuffer.isView(value)) return false;
				try {
					emnapiExternalMemory.intrinsics.arrayBuffer.byteLength.call(value);
					return false;
				} catch (_) {}
				try {
					return Object.prototype.toString.call(value) === "[object SharedArrayBuffer]";
				} catch (_) {
					return false;
				}
			},
			isDetachedArrayBuffer: function(arrayBuffer) {
				if (emnapiExternalMemory.bufferByteLength(arrayBuffer) === 0) try {
					new Uint8Array(arrayBuffer);
				} catch (_) {
					return true;
				}
				return false;
			},
			detachArrayBuffer: function(arrayBuffer, useTransfer) {
				let detachErr;
				if (useTransfer) {
					const transfer = emnapiExternalMemory.intrinsics.arrayBuffer.transfer;
					if (transfer !== void 0) {
						try {
							transfer.call(arrayBuffer, 0);
						} catch (err) {
							detachErr = err;
						}
						if (emnapiExternalMemory.isDetachedArrayBuffer(arrayBuffer)) return;
					}
				}
				let cloneErr;
				if (typeof structuredClone === "function") {
					try {
						structuredClone(null, { transfer: [arrayBuffer] });
					} catch (err) {
						cloneErr = err;
					}
					if (emnapiExternalMemory.isDetachedArrayBuffer(arrayBuffer)) return;
				}
				const MessageChannel = emnapiCtx.features.MessageChannel;
				if (!MessageChannel) throw cloneErr ?? detachErr ?? /* @__PURE__ */ new Error("MessageChannel is not supported in this environment");
				const messageChannel = new MessageChannel();
				let postErr;
				try {
					messageChannel.port1.postMessage(null, [arrayBuffer]);
				} catch (err) {
					postErr = err;
				} finally {
					try {
						messageChannel.port1.close?.();
					} catch (_) {}
					try {
						messageChannel.port2.close?.();
					} catch (_) {}
				}
				if (emnapiExternalMemory.isDetachedArrayBuffer(arrayBuffer)) return;
				throw postErr ?? cloneErr ?? detachErr ?? /* @__PURE__ */ new Error("Failed to detach ArrayBuffer");
			},
			bufferByteLength: function(buffer) {
				const intrinsics = emnapiExternalMemory.intrinsics;
				try {
					return intrinsics.arrayBuffer.byteLength.call(buffer);
				} catch (err) {
					const sharedArrayBuffer = intrinsics.sharedArrayBuffer;
					if (sharedArrayBuffer !== void 0) return sharedArrayBuffer.byteLength.call(buffer);
					const proto = Object.getPrototypeOf(buffer);
					const get = proto !== null && proto !== void 0 ? Object.getOwnPropertyDescriptor(proto, "byteLength")?.get : void 0;
					if (get === void 0) throw err;
					return get.call(buffer);
				}
			},
			bufferMaxByteLength: function(buffer) {
				const intrinsics = emnapiExternalMemory.intrinsics;
				try {
					return intrinsics.arrayBuffer.maxByteLength?.call(buffer);
				} catch (_) {
					return intrinsics.sharedArrayBuffer?.maxByteLength?.call(buffer);
				}
			},
			viewBuffer: function(view) {
				const intrinsics = emnapiExternalMemory.intrinsics;
				return intrinsics.typedArray.tag.call(view) === void 0 ? intrinsics.dataView.buffer.call(view) : intrinsics.typedArray.buffer.call(view);
			},
			viewByteOffset: function(view) {
				const intrinsics = emnapiExternalMemory.intrinsics;
				return intrinsics.typedArray.tag.call(view) === void 0 ? intrinsics.dataView.byteOffset.call(view) : intrinsics.typedArray.byteOffset.call(view);
			},
			viewLength: function(view) {
				const intrinsics = emnapiExternalMemory.intrinsics;
				return intrinsics.typedArray.tag.call(view) === void 0 ? intrinsics.dataView.byteLength.call(view) : intrinsics.typedArray.length.call(view);
			},
			getBufferFrom: function() {
				return emnapiExternalMemory.intrinsics.bufferFrom ?? (emnapiExternalMemory.intrinsics.bufferFrom = emnapiCtx.features.Buffer.from);
			},
			setBackingStore: function(backingStore, data, byteLength, arrayBuffer) {
				emnapiExternalMemory.backingStoreTable.set(backingStore, {
					data,
					byteLength,
					arrayBuffer
				});
			},
			getBackingStoreData: function(backingStore) {
				return emnapiExternalMemory.backingStoreTable.get(backingStore)?.data ?? 0;
			},
			getBackingStoreByteLength: function(backingStore) {
				return emnapiExternalMemory.backingStoreTable.get(backingStore)?.byteLength ?? 0;
			},
			deleteBackingStore: function(backingStore) {
				emnapiExternalMemory.backingStoreTable.delete(backingStore);
			},
			registerBufferAllocation: function(buffer, address, length) {
				const viewDescriptor = {
					Ctor: emnapiCtx.features.Buffer,
					address,
					length,
					ownership: emnapiExternalMemory.registry ? 0 : 1,
					runtimeAllocated: 1
				};
				emnapiExternalMemory.wasmMemoryViewTable.set(buffer, viewDescriptor);
				emnapiExternalMemory.registry?.register(viewDescriptor, address);
			},
			getArrayBufferPointer: function(arrayBuffer, shouldCopy) {
				const info = {
					address: 0,
					ownership: 0,
					runtimeAllocated: 0
				};
				if (arrayBuffer === wasmMemory.buffer) return info;
				const isDetached = emnapiExternalMemory.isDetachedArrayBuffer(arrayBuffer);
				const cachedInfo = emnapiExternalMemory.table.get(arrayBuffer);
				if (cachedInfo !== void 0) {
					if (isDetached) {
						cachedInfo.address = 0;
						return cachedInfo;
					}
					if (shouldCopy && cachedInfo.runtimeAllocated === 1) {
						const byteLength = emnapiExternalMemory.bufferByteLength(arrayBuffer);
						const userland = cachedInfo.ownership === 1;
						if (byteLength > (userland ? cachedInfo.copied : cachedInfo.capacity)) {
							let capacity = userland ? byteLength : cachedInfo.capacity * 2;
							const maxByteLength = emnapiExternalMemory.bufferMaxByteLength(arrayBuffer);
							if (maxByteLength !== void 0 && capacity > maxByteLength) capacity = maxByteLength;
							if (capacity > 0x7f000000) capacity = 0x7f000000;
							if (capacity < byteLength) capacity = byteLength;
							let pointer = _malloc(capacity);
							if (!pointer && capacity !== byteLength) {
								capacity = byteLength;
								pointer = _malloc(capacity);
							}
							if (!pointer) throw new Error("Out of memory");
							pointer >>>= 0;
							cachedInfo.address = pointer;
							cachedInfo.capacity = capacity;
							emnapiExternalMemory.registry?.register(arrayBuffer, pointer);
							emnapiExternalMemory.getHEAPU8().set(new Uint8Array(arrayBuffer, 0, byteLength), cachedInfo.address);
						} else if (!userland) emnapiExternalMemory.getHEAPU8().set(new Uint8Array(arrayBuffer, 0, byteLength), cachedInfo.address);
						cachedInfo.copied = byteLength;
					}
					return cachedInfo;
				}
				const byteLength = emnapiExternalMemory.bufferByteLength(arrayBuffer);
				if (isDetached || byteLength === 0) return info;
				if (!shouldCopy) return info;
				let pointer = _malloc(byteLength);
				if (!pointer) throw new Error("Out of memory");
				pointer >>>= 0;
				emnapiExternalMemory.getHEAPU8().set(new Uint8Array(arrayBuffer, 0, byteLength), pointer);
				info.address = pointer;
				info.ownership = emnapiExternalMemory.registry ? 0 : 1;
				info.runtimeAllocated = 1;
				info.capacity = byteLength;
				info.copied = byteLength;
				emnapiExternalMemory.table.set(arrayBuffer, info);
				emnapiExternalMemory.registry?.register(arrayBuffer, pointer);
				return info;
			},
			getOrUpdateMemoryView: function(view) {
				const intrinsics = emnapiExternalMemory.intrinsics;
				const tag = intrinsics.typedArray.tag.call(view);
				const isDataView = tag === void 0;
				const buffer = isDataView ? intrinsics.dataView.buffer.call(view) : intrinsics.typedArray.buffer.call(view);
				if (buffer === wasmMemory.buffer) {
					if (emnapiExternalMemory.wasmMemoryViewTable.get(view) === void 0) emnapiExternalMemory.wasmMemoryViewTable.set(view, {
						Ctor: isDataView ? DataView : intrinsics.ctors[tag],
						address: isDataView ? intrinsics.dataView.byteOffset.call(view) : intrinsics.typedArray.byteOffset.call(view),
						length: isDataView ? intrinsics.dataView.byteLength.call(view) : intrinsics.typedArray.length.call(view),
						ownership: 1,
						runtimeAllocated: 0
					});
					return view;
				}
				const oldViewInfo = emnapiExternalMemory.isDetachedArrayBuffer(buffer) || emnapiExternalMemory.isSharedArrayBuffer(buffer) ? emnapiExternalMemory.wasmMemoryViewTable.get(view) : void 0;
				if (oldViewInfo !== void 0) {
					const info = oldViewInfo;
					const Ctor = info.Ctor;
					let newView;
					const Buffer = emnapiCtx.features.Buffer;
					if (typeof Buffer === "function" && Ctor === Buffer) newView = emnapiExternalMemory.getBufferFrom()(wasmMemory.buffer, info.address, info.length);
					else newView = new Ctor(wasmMemory.buffer, info.address, info.length);
					emnapiExternalMemory.wasmMemoryViewTable.set(newView, info);
					return newView;
				}
				return view;
			},
			getViewPointer: function(view, shouldCopy) {
				view = emnapiExternalMemory.getOrUpdateMemoryView(view);
				const info = emnapiExternalMemory.wasmMemoryViewTable.get(view);
				if (info !== void 0) {
					const { address, ownership, runtimeAllocated } = info;
					return {
						address,
						ownership,
						runtimeAllocated,
						view
					};
				}
				const buffer = emnapiExternalMemory.viewBuffer(view);
				if (buffer === wasmMemory.buffer) return {
					address: emnapiExternalMemory.viewByteOffset(view),
					ownership: 1,
					runtimeAllocated: 0,
					view
				};
				const { address, ownership, runtimeAllocated } = emnapiExternalMemory.getArrayBufferPointer(buffer, shouldCopy);
				return {
					address: address === 0 ? 0 : address + emnapiExternalMemory.viewByteOffset(view),
					ownership,
					runtimeAllocated,
					view
				};
			},
			copyBytesFrom: function(arrayBuffer, byteOffset) {
				const copied = emnapiExternalMemory.table.get(arrayBuffer)?.copied;
				return copied === void 0 ? 1e400 : copied > byteOffset ? copied - byteOffset : 0;
			}
		};
		/**
		* Metadata layout in wasm shared memory (allocated with _malloc):
		*   offset 0:              refcount     (int32, 4 bytes - for Atomics)
		*   offset POINTER_SIZE:   external_data (pointer)
		*   offset 2*POINTER_SIZE: byte_length   (size_t)
		*   offset 3*POINTER_SIZE: finalize_cb   (pointer)
		*   offset 4*POINTER_SIZE: finalize_data (pointer)
		*   offset 5*POINTER_SIZE: finalize_hint (pointer)
		*   Total: 6 * POINTER_SIZE bytes
		*/
		/**
		* @__deps $emnapiCtx
		* @__postset
		* ```
		* emnapiExternalSAB.init();
		* ```
		*/
		const emnapiExternalSAB = {
			registry: void 0,
			handleTable: /* @__PURE__ */ new WeakMap(),
			init: function() {
				emnapiExternalSAB.handleTable = /* @__PURE__ */ new WeakMap();
				emnapiExternalSAB.registry = typeof FinalizationRegistry === "function" ? new FinalizationRegistry(function(metaPtr) {
					if (emnapiCtx?.isAborted?.()) return;
					emnapiExternalSAB.release(metaPtr);
				}) : void 0;
			},
			allocMeta: function(external_data, byte_length, finalize_cb, finalize_data, finalize_hint) {
				let metaPtr = _malloc(24);
				if (!metaPtr) throw new Error("Out of memory");
				metaPtr >>>= 0;
				Atomics.store(new Int32Array(wasmMemory.buffer, metaPtr, 1), 0, 1);
				GET_HEAP_DATA_VIEW().setUint32(metaPtr + 4, external_data, true);
				GET_HEAP_DATA_VIEW().setUint32(metaPtr + 8, byte_length, true);
				GET_HEAP_DATA_VIEW().setUint32(metaPtr + 12, finalize_cb, true);
				GET_HEAP_DATA_VIEW().setUint32(metaPtr + 16, finalize_data, true);
				GET_HEAP_DATA_VIEW().setUint32(metaPtr + 20, finalize_hint, true);
				return metaPtr;
			},
			readMeta: function(metaPtr) {
				return {
					external_data: GET_HEAP_DATA_VIEW().getUint32(metaPtr + 4, true),
					byte_length: GET_HEAP_DATA_VIEW().getUint32(metaPtr + 8, true),
					finalize_cb: GET_HEAP_DATA_VIEW().getUint32(metaPtr + 12, true),
					finalize_data: GET_HEAP_DATA_VIEW().getUint32(metaPtr + 16, true),
					finalize_hint: GET_HEAP_DATA_VIEW().getUint32(metaPtr + 20, true)
				};
			},
			release: function(metaPtr) {
				if (Atomics.sub(new Int32Array(wasmMemory.buffer, metaPtr, 1), 0, 1) === 1) {
					const info = emnapiExternalSAB.readMeta(metaPtr);
					const finalize_cb = info.finalize_cb;
					if (finalize_cb) {
						const finalize_data = info.finalize_data;
						const finalize_hint = info.finalize_hint;
						wasmTable.get(finalize_cb)(finalize_data, finalize_hint);
					}
					_free(metaPtr);
				}
			}
		};
		/**
		* @__postset
		* ```
		* emnapiString.init();
		* ```
		*/
		var emnapiString = {
			utf8Decoder: void 0,
			utf16Decoder: void 0,
			cachedMemoryBuffer: void 0,
			cachedHEAPU8: void 0,
			cachedHEAPU16: void 0,
			getHEAPU8() {
				const buffer = wasmMemory.buffer;
				if (buffer !== emnapiString.cachedMemoryBuffer || emnapiString.cachedHEAPU8?.byteLength !== buffer.byteLength) {
					emnapiString.cachedMemoryBuffer = buffer;
					emnapiString.cachedHEAPU8 = new Uint8Array(buffer);
					emnapiString.cachedHEAPU16 = void 0;
				}
				return emnapiString.cachedHEAPU8;
			},
			getHEAPU16() {
				emnapiString.getHEAPU8();
				if (emnapiString.cachedHEAPU16 === void 0) emnapiString.cachedHEAPU16 = new Uint16Array(emnapiString.cachedMemoryBuffer);
				return emnapiString.cachedHEAPU16;
			},
			getHeapViewOrCopy(heap, start, end) {
				const buffer = heap.buffer;
				const isShared = Object.prototype.toString.call(buffer) === "[object SharedArrayBuffer]";
				const isResizable = buffer.resizable === true;
				return isShared || isResizable ? heap.slice(start, end) : heap.subarray(start, end);
			},
			init() {
				emnapiString.cachedMemoryBuffer = void 0;
				emnapiString.cachedHEAPU8 = void 0;
				emnapiString.cachedHEAPU16 = void 0;
				const fallbackDecoder = { decode(bytes) {
					let inputIndex = 0;
					const pendingSize = Math.min(4096, bytes.length + 1);
					const pending = new Uint16Array(pendingSize);
					const chunks = [];
					let pendingIndex = 0;
					for (;;) {
						const more = inputIndex < bytes.length;
						if (!more || pendingIndex >= pendingSize - 1) {
							const arraylike = pending.subarray(0, pendingIndex);
							chunks.push(String.fromCharCode.apply(null, arraylike));
							if (!more) return chunks.join("");
							bytes = bytes.subarray(inputIndex);
							inputIndex = 0;
							pendingIndex = 0;
						}
						const byte1 = bytes[inputIndex++];
						if ((byte1 & 128) === 0) pending[pendingIndex++] = byte1;
						else if ((byte1 & 224) === 192) {
							const byte2 = bytes[inputIndex++] & 63;
							pending[pendingIndex++] = (byte1 & 31) << 6 | byte2;
						} else if ((byte1 & 240) === 224) {
							const byte2 = bytes[inputIndex++] & 63;
							const byte3 = bytes[inputIndex++] & 63;
							pending[pendingIndex++] = (byte1 & 31) << 12 | byte2 << 6 | byte3;
						} else if ((byte1 & 248) === 240) {
							const byte2 = bytes[inputIndex++] & 63;
							const byte3 = bytes[inputIndex++] & 63;
							const byte4 = bytes[inputIndex++] & 63;
							let codepoint = (byte1 & 7) << 18 | byte2 << 12 | byte3 << 6 | byte4;
							if (codepoint > 65535) {
								codepoint -= 65536;
								pending[pendingIndex++] = codepoint >>> 10 & 1023 | 55296;
								codepoint = 56320 | codepoint & 1023;
							}
							pending[pendingIndex++] = codepoint;
						}
					}
				} };
				let utf8Decoder;
				utf8Decoder = typeof TextDecoder === "function" ? new TextDecoder() : fallbackDecoder;
				emnapiString.utf8Decoder = utf8Decoder;
				const fallbackDecoder2 = { decode(input) {
					const bytes = new Uint16Array(input.buffer, input.byteOffset, input.byteLength / 2);
					if (bytes.length <= 4096) return String.fromCharCode.apply(null, bytes);
					const chunks = [];
					let i = 0;
					let len = 0;
					for (; i < bytes.length; i += len) {
						len = Math.min(4096, bytes.length - i);
						chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + len)));
					}
					return chunks.join("");
				} };
				let utf16Decoder;
				utf16Decoder = typeof TextDecoder === "function" ? new TextDecoder("utf-16le") : fallbackDecoder2;
				emnapiString.utf16Decoder = utf16Decoder;
			},
			lengthBytesUTF8(str) {
				let c;
				let len = 0;
				for (let i = 0; i < str.length; ++i) {
					c = str.charCodeAt(i);
					if (c <= 127) len++;
					else if (c <= 2047) len += 2;
					else if (c >= 55296 && c <= 57343) {
						len += 4;
						++i;
					} else len += 3;
				}
				return len;
			},
			UTF8ToString(ptr, length) {
				if (!ptr || !length) return "";
				ptr >>>= 0;
				const HEAPU8 = emnapiString.getHEAPU8();
				let end = ptr;
				if (length === -1 || length === 0xffffffff) for (; HEAPU8[end];) ++end;
				else end = ptr + (length >>> 0);
				length = end - ptr;
				if (length <= 16) {
					let idx = ptr;
					var str = "";
					while (idx < end) {
						var u0 = HEAPU8[idx++];
						if (!(u0 & 128)) {
							str += String.fromCharCode(u0);
							continue;
						}
						var u1 = HEAPU8[idx++] & 63;
						if ((u0 & 224) === 192) {
							str += String.fromCharCode((u0 & 31) << 6 | u1);
							continue;
						}
						var u2 = HEAPU8[idx++] & 63;
						if ((u0 & 240) === 224) u0 = (u0 & 15) << 12 | u1 << 6 | u2;
						else u0 = (u0 & 7) << 18 | u1 << 12 | u2 << 6 | HEAPU8[idx++] & 63;
						if (u0 < 65536) str += String.fromCharCode(u0);
						else {
							var ch = u0 - 65536;
							str += String.fromCharCode(55296 | ch >> 10, 56320 | ch & 1023);
						}
					}
					return str;
				}
				return emnapiString.utf8Decoder.decode(emnapiString.getHeapViewOrCopy(HEAPU8, ptr, end));
			},
			stringToUTF8(str, outPtr, maxBytesToWrite) {
				const HEAPU8 = emnapiString.getHEAPU8();
				let outIdx = outPtr;
				outIdx >>>= 0;
				if (!(maxBytesToWrite > 0)) return 0;
				var startIdx = outIdx;
				var endIdx = outIdx + maxBytesToWrite - 1;
				for (var i = 0; i < str.length; ++i) {
					var u = str.charCodeAt(i);
					if (u >= 55296 && u <= 57343) {
						var u1 = str.charCodeAt(++i);
						u = 65536 + ((u & 1023) << 10) | u1 & 1023;
					}
					if (u <= 127) {
						if (outIdx >= endIdx) break;
						HEAPU8[outIdx++] = u;
					} else if (u <= 2047) {
						if (outIdx + 1 >= endIdx) break;
						HEAPU8[outIdx++] = 192 | u >> 6;
						HEAPU8[outIdx++] = 128 | u & 63;
					} else if (u <= 65535) {
						if (outIdx + 2 >= endIdx) break;
						HEAPU8[outIdx++] = 224 | u >> 12;
						HEAPU8[outIdx++] = 128 | u >> 6 & 63;
						HEAPU8[outIdx++] = 128 | u & 63;
					} else {
						if (outIdx + 3 >= endIdx) break;
						HEAPU8[outIdx++] = 240 | u >> 18;
						HEAPU8[outIdx++] = 128 | u >> 12 & 63;
						HEAPU8[outIdx++] = 128 | u >> 6 & 63;
						HEAPU8[outIdx++] = 128 | u & 63;
					}
				}
				HEAPU8[outIdx] = 0;
				return outIdx - startIdx;
			},
			UTF16ToString(ptr, length) {
				if (!ptr || !length) return "";
				ptr >>>= 0;
				let end = ptr;
				if (length === -1 || length === 0xffffffff) {
					let idx = end >>> 1;
					const HEAPU16 = emnapiString.getHEAPU16();
					while (HEAPU16[idx]) ++idx;
					end = idx << 1 >>> 0;
				} else end = ptr + (length >>> 0) * 2;
				length = end - ptr;
				if (length <= 32) return String.fromCharCode.apply(null, new Uint16Array(wasmMemory.buffer, ptr, length / 2));
				const HEAPU8 = emnapiString.getHEAPU8();
				return emnapiString.utf16Decoder.decode(emnapiString.getHeapViewOrCopy(HEAPU8, ptr, end));
			},
			stringToUTF16(str, outPtr, maxBytesToWrite) {
				if (maxBytesToWrite === void 0) maxBytesToWrite = 0x7fffffff;
				if (maxBytesToWrite < 2) return 0;
				maxBytesToWrite -= 2;
				var startPtr = outPtr;
				var numCharsToWrite = maxBytesToWrite < str.length * 2 ? maxBytesToWrite / 2 : str.length;
				for (var i = 0; i < numCharsToWrite; ++i) {
					var codeUnit = str.charCodeAt(i);
					GET_HEAP_DATA_VIEW().setInt16(outPtr, codeUnit, true);
					outPtr += 2;
				}
				GET_HEAP_DATA_VIEW().setInt16(outPtr, 0, true);
				return outPtr - startPtr;
			},
			newString(env, str, length, result, stringMaker) {
				length >>>= 0;
				if (!env) return 1;
				const envObject = emnapiEnv;
				envObject.checkGCAccess();
				const autoLength = length === -1 || length === 0xffffffff;
				const sizelength = length >>> 0;
				if (length !== 0) {
					if (!str) return envObject.setLastError(1);
				}
				if (!result) return envObject.setLastError(1);
				if (!(autoLength || sizelength <= 0x7fffffff)) return envObject.setLastError(1);
				str >>>= 0;
				const strValue = stringMaker(str, autoLength, sizelength);
				result >>>= 0;
				const value = emnapiCtx.napiValueFromJsValue(strValue);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return envObject.clearLastError();
			},
			newExternalString(env, str, length, finalize_callback, finalize_hint, result, copied, createApi, stringMaker) {
				length >>>= 0;
				if (!env) return 1;
				const envObject = emnapiEnv;
				envObject.checkGCAccess();
				const autoLength = length === -1 || length === 0xffffffff;
				const sizelength = length >>> 0;
				if (length !== 0) {
					if (!str) return envObject.setLastError(1);
				}
				if (!result) return envObject.setLastError(1);
				if (!(autoLength || sizelength <= 0x7fffffff)) return envObject.setLastError(1);
				const status = createApi(env, str, length, result);
				if (status === 0) {
					if (copied) GET_HEAP_DATA_VIEW().setInt8(copied, 1, true);
					if (finalize_callback) envObject.callFinalizer(finalize_callback, str, finalize_hint);
				}
				return status;
			},
			encode(str, autoLength, sizeLength, convert) {
				let latin1String = "";
				let len = 0;
				if (autoLength) while (true) {
					const ch = GET_HEAP_DATA_VIEW().getUint8(str, true);
					if (!ch) break;
					latin1String += convert(ch);
					str++;
				}
				else while (len < sizeLength) {
					const ch = GET_HEAP_DATA_VIEW().getUint8(str, true);
					if (!ch) break;
					latin1String += convert(ch);
					len++;
					str++;
				}
				return latin1String;
			}
		};
		/**
		* @__sig ippp
		*/
		function napi_get_array_length(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				if (!Array.isArray(jsValue)) return envObject.setLastError(8);
				result >>>= 0;
				const v = jsValue.length >>> 0;
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppp
		*/
		function napi_get_arraybuffer_info(env, arraybuffer, data, byte_length) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!arraybuffer) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(arraybuffer);
			if (!emnapiExternalMemory.isArrayBuffer(jsValue) && !emnapiExternalMemory.isSharedArrayBuffer(jsValue)) return envObject.setLastError(1);
			const len = emnapiExternalMemory.bufferByteLength(jsValue);
			if (data) {
				data >>>= 0;
				const p = emnapiExternalMemory.getArrayBufferPointer(jsValue, true).address;
				GET_HEAP_DATA_VIEW().setUint32(data, p, true);
			}
			if (byte_length) {
				byte_length >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(byte_length, len, true);
			}
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function node_api_set_prototype(env, object, value) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				const obj = emnapiCtx.jsValueFromNapiValue(object);
				if (obj == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof obj;
				let v;
				try {
					v = type === "object" && obj !== null || type === "function" ? obj : Object(obj);
				} catch (_) {
					return envObject.setLastError(2);
				}
				const val = emnapiCtx.jsValueFromNapiValue(value);
				Object.setPrototypeOf(v, val);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ippp
		*/
		function napi_get_prototype(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				result >>>= 0;
				const p = emnapiCtx.napiValueFromJsValue(Object.getPrototypeOf(v));
				GET_HEAP_DATA_VIEW().setUint32(result, p, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ippppppp
		*/
		function napi_get_typedarray_info(env, typedarray, type, length, data, arraybuffer, byte_offset) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!typedarray) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(typedarray);
			if (!emnapiExternalMemory.intrinsics.isView(jsValue)) return envObject.setLastError(1);
			let v = jsValue;
			if (type) {
				type >>>= 0;
				let t;
				switch (emnapiExternalMemory.intrinsics.typedArray.tag.call(v)) {
					case "Int8Array":
						t = 0;
						break;
					case "Uint8Array":
						t = 1;
						break;
					case "Uint8ClampedArray":
						t = 2;
						break;
					case "Int16Array":
						t = 3;
						break;
					case "Uint16Array":
						t = 4;
						break;
					case "Int32Array":
						t = 5;
						break;
					case "Uint32Array":
						t = 6;
						break;
					case "Float16Array":
						t = 11;
						break;
					case "Float32Array":
						t = 7;
						break;
					case "Float64Array":
						t = 8;
						break;
					case "BigInt64Array":
						t = 9;
						break;
					case "BigUint64Array":
						t = 10;
						break;
					default: return envObject.setLastError(9);
				}
				GET_HEAP_DATA_VIEW().setInt32(type, t, true);
			}
			v = emnapiExternalMemory.getOrUpdateMemoryView(v);
			if (length) {
				length >>>= 0;
				const len = emnapiExternalMemory.viewLength(v);
				GET_HEAP_DATA_VIEW().setUint32(length, len, true);
			}
			if (data || arraybuffer) {
				if (data) {
					data >>>= 0;
					const vp = emnapiExternalMemory.getViewPointer(v, true);
					v = vp.view;
					const p = vp.address;
					GET_HEAP_DATA_VIEW().setUint32(data, p, true);
				}
				if (arraybuffer) {
					arraybuffer >>>= 0;
					const ab = emnapiCtx.napiValueFromJsValue(emnapiExternalMemory.viewBuffer(v));
					GET_HEAP_DATA_VIEW().setUint32(arraybuffer, ab, true);
				}
			}
			if (byte_offset) {
				byte_offset >>>= 0;
				const offset = emnapiExternalMemory.viewByteOffset(v);
				GET_HEAP_DATA_VIEW().setUint32(byte_offset, offset, true);
			}
			return envObject.clearLastError();
		}
		/**
		* @__sig ipppp
		*/
		function napi_get_buffer_info(env, buffer, data, length) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!buffer) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(buffer);
			const Buffer = emnapiCtx.features.Buffer;
			if (!(emnapiExternalMemory.intrinsics.isView(jsValue) || typeof Buffer === "function" && Buffer.isBuffer(jsValue))) return envObject.setLastError(1);
			if (emnapiExternalMemory.intrinsics.typedArray.tag.call(jsValue) === void 0) return napi_get_dataview_info(env, buffer, length, data, 0, 0);
			return napi_get_typedarray_info(env, buffer, 0, length, data, 0, 0);
		}
		/**
		* @__sig ipppppp
		*/
		function napi_get_dataview_info(env, dataview, byte_length, data, arraybuffer, byte_offset) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!dataview) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(dataview);
			if (!emnapiExternalMemory.intrinsics.isView(jsValue) || emnapiExternalMemory.intrinsics.typedArray.tag.call(jsValue) !== void 0) return envObject.setLastError(1);
			let v = emnapiExternalMemory.getOrUpdateMemoryView(jsValue);
			if (byte_length) {
				byte_length >>>= 0;
				const len = emnapiExternalMemory.viewLength(v);
				GET_HEAP_DATA_VIEW().setUint32(byte_length, len, true);
			}
			if (data || arraybuffer) {
				if (data) {
					data >>>= 0;
					const vp = emnapiExternalMemory.getViewPointer(v, true);
					v = vp.view;
					const p = vp.address;
					GET_HEAP_DATA_VIEW().setUint32(data, p, true);
				}
				if (arraybuffer) {
					arraybuffer >>>= 0;
					const ab = emnapiCtx.napiValueFromJsValue(emnapiExternalMemory.viewBuffer(v));
					GET_HEAP_DATA_VIEW().setUint32(arraybuffer, ab, true);
				}
			}
			if (byte_offset) {
				byte_offset >>>= 0;
				const offset = emnapiExternalMemory.viewByteOffset(v);
				GET_HEAP_DATA_VIEW().setUint32(byte_offset, offset, true);
			}
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_get_date_value(env, value, result) {
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				if (!(jsValue instanceof Date)) return envObject.setLastError(1);
				result >>>= 0;
				v = jsValue.valueOf();
				GET_HEAP_DATA_VIEW().setFloat64(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ippp
		*/
		function napi_get_value_bool(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "boolean") return envObject.setLastError(7);
			result >>>= 0;
			const r = jsValue ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_get_value_double(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "number") return envObject.setLastError(6);
			result >>>= 0;
			const r = jsValue;
			GET_HEAP_DATA_VIEW().setFloat64(result, r, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipppp
		*/
		function napi_get_value_bigint_int64(env, value, result, lossless) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!emnapiCtx.features.BigInt) return envObject.setLastError(9);
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			if (!lossless) return envObject.setLastError(1);
			const numberValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof numberValue !== "bigint") return envObject.setLastError(6);
			lossless >>>= 0;
			result >>>= 0;
			const int64Value = BigInt.asIntN(64, numberValue);
			const isLossless = int64Value === numberValue ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(lossless, isLossless, true);
			const low = Number(int64Value & BigInt(0xffffffff));
			const high = Number(int64Value >> BigInt(32));
			GET_HEAP_DATA_VIEW().setInt32(result, low, true);
			GET_HEAP_DATA_VIEW().setInt32(result + 4, high, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipppp
		*/
		function napi_get_value_bigint_uint64(env, value, result, lossless) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!emnapiCtx.features.BigInt) return envObject.setLastError(9);
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			if (!lossless) return envObject.setLastError(1);
			const numberValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof numberValue !== "bigint") return envObject.setLastError(6);
			lossless >>>= 0;
			result >>>= 0;
			const uint64Value = BigInt.asUintN(64, numberValue);
			const isLossless = uint64Value === numberValue ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(lossless, isLossless, true);
			const low = Number(uint64Value & BigInt(0xffffffff));
			const high = Number(uint64Value >> BigInt(32));
			GET_HEAP_DATA_VIEW().setUint32(result, low, true);
			GET_HEAP_DATA_VIEW().setUint32(result + 4, high, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippppp
		*/
		function napi_get_value_bigint_words(env, value, sign_bit, word_count, words) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!emnapiCtx.features.BigInt) return envObject.setLastError(9);
			if (!value) return envObject.setLastError(1);
			if (!word_count) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "bigint") return envObject.setLastError(17);
			const isMinus = jsValue < BigInt(0);
			sign_bit >>>= 0;
			words >>>= 0;
			word_count >>>= 0;
			let word_count_int = GET_HEAP_DATA_VIEW().getUint32(word_count, true);
			word_count_int >>>= 0;
			let wordCount = 0;
			const magnitude = isMinus ? -jsValue : jsValue;
			let bigintValue = magnitude;
			while (bigintValue !== BigInt(0)) {
				wordCount++;
				bigintValue = bigintValue >> BigInt(64);
			}
			if (!sign_bit && !words) {
				word_count_int = wordCount;
				GET_HEAP_DATA_VIEW().setUint32(word_count, word_count_int, true);
			} else {
				if (!sign_bit) return envObject.setLastError(1);
				if (!words) return envObject.setLastError(1);
				bigintValue = magnitude;
				const len = Math.min(word_count_int, wordCount);
				for (let i = 0; i < len; i++) {
					const uint64 = BigInt.asUintN(64, bigintValue);
					const low = Number(uint64 & BigInt(0xffffffff));
					const high = Number(uint64 >> BigInt(32));
					GET_HEAP_DATA_VIEW().setUint32(words + i * 8, low, true);
					GET_HEAP_DATA_VIEW().setUint32(words + (i * 8 + 4), high, true);
					bigintValue = bigintValue >> BigInt(64);
				}
				GET_HEAP_DATA_VIEW().setInt32(sign_bit, isMinus ? 1 : 0, true);
				GET_HEAP_DATA_VIEW().setUint32(word_count, len, true);
			}
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_get_value_external(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (!emnapiCtx.isExternal(jsValue)) return envObject.setLastError(1);
			result >>>= 0;
			const p = emnapiCtx.getExternalValue(jsValue);
			GET_HEAP_DATA_VIEW().setUint32(result, p, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_get_value_int32(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "number") return envObject.setLastError(6);
			result >>>= 0;
			const v = jsValue | 0;
			GET_HEAP_DATA_VIEW().setInt32(result, v, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_get_value_int64(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "number") return envObject.setLastError(6);
			const numberValue = jsValue;
			result >>>= 0;
			if (numberValue === Number.POSITIVE_INFINITY || numberValue === Number.NEGATIVE_INFINITY || isNaN(numberValue)) {
				GET_HEAP_DATA_VIEW().setInt32(result, 0, true);
				GET_HEAP_DATA_VIEW().setInt32(result + 4, 0, true);
			} else if (numberValue < -0x8000000000000000) {
				GET_HEAP_DATA_VIEW().setInt32(result, 0, true);
				GET_HEAP_DATA_VIEW().setInt32(result + 4, 0x80000000, true);
			} else if (numberValue >= 0x8000000000000000) {
				GET_HEAP_DATA_VIEW().setUint32(result, 0xffffffff, true);
				GET_HEAP_DATA_VIEW().setUint32(result + 4, 0x7fffffff, true);
			} else $emnapiSetValueI64(result, Math.trunc(numberValue));
			return envObject.clearLastError();
		}
		/**
		* @__sig ippppp
		*/
		function napi_get_value_string_latin1(env, value, buf, buf_size, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			result >>>= 0;
			buf >>>= 0;
			buf_size >>>= 0;
			buf_size = buf_size >>> 0;
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "string") return envObject.setLastError(3);
			if (!buf) {
				if (!result) return envObject.setLastError(1);
				GET_HEAP_DATA_VIEW().setUint32(result, jsValue.length, true);
			} else if (buf_size !== 0) {
				const copied = Math.min(jsValue.length, buf_size - 1);
				let v;
				for (let i = 0; i < copied; ++i) {
					v = jsValue.charCodeAt(i) & 255;
					GET_HEAP_DATA_VIEW().setUint8(buf + i, v, true);
				}
				GET_HEAP_DATA_VIEW().setUint8(buf + copied, 0, true);
				if (result) GET_HEAP_DATA_VIEW().setUint32(result, copied, true);
			} else if (result) GET_HEAP_DATA_VIEW().setUint32(result, 0, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippppp
		*/
		function napi_get_value_string_utf8(env, value, buf, buf_size, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			result >>>= 0;
			buf >>>= 0;
			buf_size >>>= 0;
			buf_size = buf_size >>> 0;
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "string") return envObject.setLastError(3);
			if (!buf) {
				if (!result) return envObject.setLastError(1);
				const strLength = emnapiString.lengthBytesUTF8(jsValue);
				GET_HEAP_DATA_VIEW().setUint32(result, strLength, true);
			} else if (buf_size !== 0) {
				const copied = emnapiString.stringToUTF8(jsValue, buf, buf_size);
				if (result) GET_HEAP_DATA_VIEW().setUint32(result, copied, true);
			} else if (result) GET_HEAP_DATA_VIEW().setUint32(result, 0, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippppp
		*/
		function napi_get_value_string_utf16(env, value, buf, buf_size, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			result >>>= 0;
			buf >>>= 0;
			buf_size >>>= 0;
			buf_size = buf_size >>> 0;
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "string") return envObject.setLastError(3);
			if (!buf) {
				if (!result) return envObject.setLastError(1);
				GET_HEAP_DATA_VIEW().setUint32(result, jsValue.length, true);
			} else if (buf_size !== 0) {
				const copied = emnapiString.stringToUTF16(jsValue, buf, buf_size * 2);
				if (result) GET_HEAP_DATA_VIEW().setUint32(result, copied / 2, true);
			} else if (result) GET_HEAP_DATA_VIEW().setUint32(result, 0, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_get_value_uint32(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			if (typeof jsValue !== "number") return envObject.setLastError(6);
			result >>>= 0;
			const v = jsValue >>> 0;
			GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			return envObject.clearLastError();
		}
		var convert2cMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_get_array_length,
			napi_get_arraybuffer_info,
			napi_get_buffer_info,
			napi_get_dataview_info,
			napi_get_date_value,
			napi_get_prototype,
			napi_get_typedarray_info,
			napi_get_value_bigint_int64,
			napi_get_value_bigint_uint64,
			napi_get_value_bigint_words,
			napi_get_value_bool,
			napi_get_value_double,
			napi_get_value_external,
			napi_get_value_int32,
			napi_get_value_int64,
			napi_get_value_string_latin1,
			napi_get_value_string_utf16,
			napi_get_value_string_utf8,
			napi_get_value_uint32,
			node_api_set_prototype
		});
		/**
		* @__sig ipip
		*/
		function napi_create_int32(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const v = emnapiCtx.napiValueFromJsValue(value);
			GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipip
		*/
		function napi_create_uint32(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const v = emnapiCtx.napiValueFromJsValue(value >>> 0);
			GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipjp
		*/
		function napi_create_int64(env, low, high, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			let value;
			if (!high) return envObject.setLastError(1);
			value = Number(low);
			const v1 = emnapiCtx.napiValueFromJsValue(value);
			high >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(high, v1, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipdp
		*/
		function napi_create_double(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const v = emnapiCtx.napiValueFromJsValue(value);
			GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipppp
		*/
		function napi_create_string_latin1(env, str, length, result) {
			return emnapiString.newString(env, str, length, result, (str, autoLength, sizeLength) => {
				return emnapiString.encode(str, autoLength, sizeLength, (c) => String.fromCharCode(c));
			});
		}
		/**
		* @__sig ipppp
		*/
		function napi_create_string_utf16(env, str, length, result) {
			return emnapiString.newString(env, str, length, result, (str) => {
				return emnapiString.UTF16ToString(str, length);
			});
		}
		/**
		* @__sig ipppp
		*/
		function napi_create_string_utf8(env, str, length, result) {
			return emnapiString.newString(env, str, length, result, (str) => {
				return emnapiString.UTF8ToString(str, length);
			});
		}
		/**
		* @__sig ippppppp
		*/
		function node_api_create_external_string_latin1(env, str, length, finalize_callback, finalize_hint, result, copied) {
			return emnapiString.newExternalString(env, str, length, finalize_callback, finalize_hint, result, copied, napi_create_string_latin1, void 0);
		}
		/**
		* @__sig ippppppp
		*/
		function node_api_create_external_string_utf16(env, str, length, finalize_callback, finalize_hint, result, copied) {
			return emnapiString.newExternalString(env, str, length, finalize_callback, finalize_hint, result, copied, napi_create_string_utf16, void 0);
		}
		/**
		* @__sig ipppp
		*/
		function node_api_create_property_key_latin1(env, str, length, result) {
			return napi_create_string_latin1(env, str, length, result);
		}
		/**
		* @__sig ipppp
		*/
		function node_api_create_property_key_utf8(env, str, length, result) {
			return napi_create_string_utf8(env, str, length, result);
		}
		/**
		* @__sig ipppp
		*/
		function node_api_create_property_key_utf16(env, str, length, result) {
			return napi_create_string_utf16(env, str, length, result);
		}
		/**
		* @__sig ipjp
		*/
		function napi_create_bigint_int64(env, low, high, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!emnapiCtx.features.BigInt) return envObject.setLastError(9);
			let value;
			if (!high) return envObject.setLastError(1);
			value = low;
			const v1 = emnapiCtx.napiValueFromJsValue(value);
			high >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(high, v1, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipjp
		*/
		function napi_create_bigint_uint64(env, low, high, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!emnapiCtx.features.BigInt) return envObject.setLastError(9);
			let value;
			if (!high) return envObject.setLastError(1);
			value = BigInt.asUintN(64, low);
			const v1 = emnapiCtx.napiValueFromJsValue(value);
			high >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(high, v1, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipippp
		*/
		function napi_create_bigint_words(env, sign_bit, word_count, words, result) {
			let v, i;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!emnapiCtx.features.BigInt) return envObject.setLastError(9);
				if (!result) return envObject.setLastError(1);
				words >>>= 0;
				word_count >>>= 0;
				word_count = word_count >>> 0;
				if (word_count > 0x7fffffff) return envObject.setLastError(1);
				if (word_count > 16384) throw new RangeError("Maximum BigInt size exceeded");
				let value = BigInt(0);
				for (i = word_count; i > 0; --i) {
					const wordIndex = i - 1;
					const low = GET_HEAP_DATA_VIEW().getUint32(words + wordIndex * 8, true);
					const high = GET_HEAP_DATA_VIEW().getUint32(words + (wordIndex * 8 + 4), true);
					const wordi = BigInt(low) | BigInt(high) << BigInt(32);
					value = value << BigInt(64) | wordi;
				}
				if (sign_bit % 2 !== 0) value = -value;
				result >>>= 0;
				v = emnapiCtx.napiValueFromJsValue(value);
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		var convert2napiMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_create_bigint_int64,
			napi_create_bigint_uint64,
			napi_create_bigint_words,
			napi_create_double,
			napi_create_int32,
			napi_create_int64,
			napi_create_string_latin1,
			napi_create_string_utf16,
			napi_create_string_utf8,
			napi_create_uint32,
			node_api_create_external_string_latin1,
			node_api_create_external_string_utf16,
			node_api_create_property_key_latin1,
			node_api_create_property_key_utf16,
			node_api_create_property_key_utf8
		});
		function emnapiCreateFunction(envObject, utf8name, length, cb, data) {
			utf8name >>>= 0;
			const functionName = !utf8name || !length ? "" : emnapiString.UTF8ToString(utf8name, length);
			let dynamicExecution = true;
			if (!functionName) return {
				status: 0,
				f: emnapiCtx.createFunction(envObject, wasmTable.get(cb), data, functionName, dynamicExecution)
			};
			if (!/^[_$a-zA-Z][_$a-zA-Z0-9]*$/.test(functionName)) return {
				status: 1,
				f: void 0
			};
			return {
				status: 0,
				f: emnapiCtx.createFunction(envObject, wasmTable.get(cb), data, functionName, dynamicExecution)
			};
		}
		function emnapiDefineProperty(envObject, obj, propertyName, method, getter, setter, value, attributes, data) {
			if (getter || setter) {
				let localGetter;
				let localSetter;
				if (getter) localGetter = emnapiCreateFunction(envObject, 0, 0, getter, data).f;
				if (setter) localSetter = emnapiCreateFunction(envObject, 0, 0, setter, data).f;
				const desc = {
					configurable: (attributes & 4) !== 0,
					enumerable: (attributes & 2) !== 0,
					get: localGetter,
					set: localSetter
				};
				Object.defineProperty(obj, propertyName, desc);
			} else if (method) {
				const localMethod = emnapiCreateFunction(envObject, 0, 0, method, data).f;
				const desc = {
					configurable: (attributes & 4) !== 0,
					enumerable: (attributes & 2) !== 0,
					writable: (attributes & 1) !== 0,
					value: localMethod
				};
				Object.defineProperty(obj, propertyName, desc);
			} else {
				const desc = {
					configurable: (attributes & 4) !== 0,
					enumerable: (attributes & 2) !== 0,
					writable: (attributes & 1) !== 0,
					value: emnapiCtx.jsValueFromNapiValue(value)
				};
				Object.defineProperty(obj, propertyName, desc);
			}
		}
		function emnapiGetHandle(js_object) {
			let jsValue = emnapiCtx.jsValueFromNapiValue(js_object);
			const type = typeof jsValue;
			if (!(type === "object" && jsValue !== null || type === "function")) return { status: 1 };
			if (typeof emnapiExternalMemory !== "undefined" && ArrayBuffer.isView(jsValue)) {
				if (emnapiExternalMemory.wasmMemoryViewTable.has(jsValue)) jsValue = emnapiExternalMemory.wasmMemoryViewTable.get(jsValue);
			}
			return {
				status: 0,
				value: jsValue
			};
		}
		function emnapiWrap(env, js_object, native_object, finalize_cb, finalize_hint, result) {
			let referenceId;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!emnapiCtx.features.finalizer) {
					if (finalize_cb) throw emnapiCtx.createNotSupportWeakRefError("napi_wrap", "Parameter \"finalize_cb\" must be 0(NULL)");
					if (result) throw emnapiCtx.createNotSupportWeakRefError("napi_wrap", "Parameter \"result\" must be 0(NULL)");
				}
				if (!js_object) return envObject.setLastError(1);
				const handleResult = emnapiGetHandle(js_object);
				if (handleResult.status !== 0) return envObject.setLastError(handleResult.status);
				const v = handleResult.value;
				if (envObject.getObjectBinding(v).wrapped !== 0) return envObject.setLastError(1);
				const id = emnapiCtx.napiValueFromJsValue(v);
				let reference;
				if (result) {
					if (!finalize_cb) return envObject.setLastError(1);
					reference = emnapiCtx.createReferenceWithFinalizer(envObject, id, 0, 1, finalize_cb, native_object, finalize_hint);
					result >>>= 0;
					referenceId = reference.id;
					GET_HEAP_DATA_VIEW().setUint32(result, referenceId, true);
				} else if (finalize_cb) reference = emnapiCtx.createReferenceWithFinalizer(envObject, id, 0, 0, finalize_cb, native_object, finalize_hint);
				else reference = emnapiCtx.createReferenceWithData(envObject, id, 0, 0, native_object);
				envObject.getObjectBinding(v).wrapped = reference.id;
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		function emnapiUnwrap(env, js_object, result, action) {
			let data;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!js_object) return envObject.setLastError(1);
				if (action === 0) {
					if (!result) return envObject.setLastError(1);
				}
				const value = emnapiCtx.jsValueFromNapiValue(js_object);
				const type = typeof value;
				if (!(type === "object" && value !== null || type === "function")) return envObject.setLastError(1);
				const binding = envObject.getObjectBinding(value);
				const referenceId = binding.wrapped;
				const ref = emnapiCtx.getRef(referenceId);
				if (!ref) return envObject.setLastError(1);
				if (result) {
					result >>>= 0;
					data = ref.data();
					GET_HEAP_DATA_VIEW().setUint32(result, data, true);
				}
				if (action === 1) {
					binding.wrapped = 0;
					if (ref.ownership() === 1) ref.resetFinalizer();
					else ref.dispose();
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppppppp
		*/
		function napi_define_class(env, utf8name, length, constructor, callback_data, property_count, properties, result) {
			let propPtr, valueHandleId, attributes;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!constructor) return envObject.setLastError(1);
				length >>>= 0;
				properties >>>= 0;
				property_count >>>= 0;
				property_count = property_count >>> 0;
				if (property_count > 0) {
					if (!properties) return envObject.setLastError(1);
				}
				if (!(length >= -1 && length <= 0x7fffffff || length === 0xffffffff) || !utf8name) return envObject.setLastError(1);
				const fresult = emnapiCreateFunction(envObject, utf8name, length, constructor, callback_data);
				if (fresult.status !== 0) return envObject.setLastError(fresult.status);
				const F = fresult.f;
				let propertyName;
				for (let i = 0; i < property_count; i++) {
					propPtr = properties + i * 32;
					const utf8Name = GET_HEAP_DATA_VIEW().getUint32(propPtr, true);
					const name = GET_HEAP_DATA_VIEW().getUint32(propPtr + 4, true);
					const method = GET_HEAP_DATA_VIEW().getUint32(propPtr + 8, true);
					const getter = GET_HEAP_DATA_VIEW().getUint32(propPtr + 12, true);
					const setter = GET_HEAP_DATA_VIEW().getUint32(propPtr + 16, true);
					const value = GET_HEAP_DATA_VIEW().getUint32(propPtr + 20, true);
					attributes = GET_HEAP_DATA_VIEW().getInt32(propPtr + 24, true);
					attributes >>>= 0;
					const data = GET_HEAP_DATA_VIEW().getUint32(propPtr + 28, true);
					if (utf8Name) propertyName = emnapiString.UTF8ToString(utf8Name, -1);
					else {
						if (!name) return envObject.setLastError(4);
						propertyName = emnapiCtx.jsValueFromNapiValue(name);
						if (typeof propertyName !== "string" && typeof propertyName !== "symbol") return envObject.setLastError(4);
					}
					if ((attributes & 1024) !== 0) {
						emnapiDefineProperty(envObject, F, propertyName, method, getter, setter, value, attributes, data);
						continue;
					}
					emnapiDefineProperty(envObject, F.prototype, propertyName, method, getter, setter, value, attributes, data);
				}
				valueHandleId = emnapiCtx.napiValueFromJsValue(F);
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(result, valueHandleId, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppppp
		*/
		function napi_wrap(env, js_object, native_object, finalize_cb, finalize_hint, result) {
			return emnapiWrap(env, js_object, native_object, finalize_cb, finalize_hint, result);
		}
		/**
		* @__sig ippp
		*/
		function napi_unwrap(env, js_object, result) {
			return emnapiUnwrap(env, js_object, result, 0);
		}
		/**
		* @__sig ippp
		*/
		function napi_remove_wrap(env, js_object, result) {
			return emnapiUnwrap(env, js_object, result, 1);
		}
		/**
		* @__sig ippp
		*/
		function napi_type_tag_object(env, object, type_tag) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!object) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 1);
				const value = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof value;
				if (!(type === "object" && value !== null || type === "function")) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 2);
				type_tag >>>= 0;
				if (!type_tag) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 1);
				const binding = envObject.getObjectBinding(value);
				if (binding.tag !== null) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 1);
				const tag = /* @__PURE__ */ new Uint8Array(16);
				tag.set(new Uint8Array(wasmMemory.buffer, type_tag, 16));
				binding.tag = new Uint32Array(tag.buffer);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppp
		*/
		function napi_check_object_type_tag(env, object, type_tag, result) {
			let ret = true;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!object) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 1);
				const value = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof value;
				if (!(type === "object" && value !== null || type === "function")) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 2);
				if (!type_tag) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 1);
				if (!result) return envObject.setLastError(!envObject.lastException.isEmpty() ? 10 : 1);
				const binding = envObject.getObjectBinding(value);
				if (binding.tag !== null) {
					type_tag >>>= 0;
					const tag = binding.tag;
					const typeTag = new Uint32Array(wasmMemory.buffer, type_tag, 4);
					ret = tag[0] === typeTag[0] && tag[1] === typeTag[1] && tag[2] === typeTag[2] && tag[3] === typeTag[3];
				} else ret = false;
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setInt8(result, ret ? 1 : 0, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppppp
		*/
		function napi_add_finalizer(env, js_object, finalize_data, finalize_cb, finalize_hint, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!emnapiCtx.features.finalizer) return envObject.setLastError(9);
			if (!js_object) return envObject.setLastError(1);
			if (!finalize_cb) return envObject.setLastError(1);
			const handleResult = emnapiGetHandle(js_object);
			if (handleResult.status !== 0) return envObject.setLastError(handleResult.status);
			const id = emnapiCtx.napiValueFromJsValue(handleResult.value);
			const ownership = !result ? 0 : 1;
			finalize_data >>>= 0;
			finalize_cb >>>= 0;
			finalize_hint >>>= 0;
			const reference = emnapiCtx.createReferenceWithFinalizer(envObject, id, 0, ownership, finalize_cb, finalize_data, finalize_hint);
			if (result) {
				result >>>= 0;
				const referenceId = reference.id;
				GET_HEAP_DATA_VIEW().setUint32(result, referenceId, true);
			}
			return envObject.clearLastError();
		}
		/**
		* @__sig ipppp
		*/
		function node_api_post_finalizer(env, finalize_cb, finalize_data, finalize_hint) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.enqueueFinalizer(emnapiCtx.createTrackedFinalizer(envObject, finalize_cb, finalize_data, finalize_hint));
			return envObject.clearLastError();
		}
		var wrapMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_add_finalizer,
			napi_check_object_type_tag,
			napi_define_class,
			napi_remove_wrap,
			napi_type_tag_object,
			napi_unwrap,
			napi_wrap,
			node_api_post_finalizer
		});
		/**
		* @__sig vpippi
		*/
		function emnapi_debug(file, lineno, str, ptr, type) {
			str >>>= 0;
			file >>>= 0;
			const string = str ? emnapiString.UTF8ToString(str, -1) : "";
			const logArgs = [`[emnapi_debug] ${emnapiString.UTF8ToString(file, -1)}:${lineno} ${string} ${ptr}`];
			if (ptr) logArgs.push(type === 1 ? emnapiCtx.isolate.getRef(ptr) : emnapiCtx.jsValueFromNapiValue(ptr));
			console.log(...logArgs);
			debugger;
		}
		/**
		* @__sig ipippppp
		*/
		function emnapi_create_memory_view(env, typedarray_type, external_data, byte_length, finalize_cb, finalize_hint, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				byte_length >>>= 0;
				external_data >>>= 0;
				result >>>= 0;
				byte_length = byte_length >>> 0;
				if (!external_data) byte_length = 0;
				if (byte_length > 0x7fffffff) throw new RangeError("Cannot create a memory view larger than 2147483647 bytes");
				if (external_data + byte_length > wasmMemory.buffer.byteLength) throw new RangeError("Memory out of range");
				if (!emnapiCtx.features.finalizer && finalize_cb) throw emnapiCtx.createNotSupportWeakRefError("emnapi_create_memory_view", "Parameter \"finalize_cb\" must be 0(NULL)");
				let viewDescriptor;
				switch (typedarray_type) {
					case 0:
						viewDescriptor = {
							Ctor: Int8Array,
							address: external_data,
							length: byte_length,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 1:
						viewDescriptor = {
							Ctor: Uint8Array,
							address: external_data,
							length: byte_length,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 2:
						viewDescriptor = {
							Ctor: Uint8ClampedArray,
							address: external_data,
							length: byte_length,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 3:
						viewDescriptor = {
							Ctor: Int16Array,
							address: external_data,
							length: byte_length >> 1,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 4:
						viewDescriptor = {
							Ctor: Uint16Array,
							address: external_data,
							length: byte_length >> 1,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 5:
						viewDescriptor = {
							Ctor: Int32Array,
							address: external_data,
							length: byte_length >> 2,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 6:
						viewDescriptor = {
							Ctor: Uint32Array,
							address: external_data,
							length: byte_length >> 2,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 7:
						viewDescriptor = {
							Ctor: Float32Array,
							address: external_data,
							length: byte_length >> 2,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 8:
						viewDescriptor = {
							Ctor: Float64Array,
							address: external_data,
							length: byte_length >> 3,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 9:
						viewDescriptor = {
							Ctor: BigInt64Array,
							address: external_data,
							length: byte_length >> 3,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 10:
						viewDescriptor = {
							Ctor: BigUint64Array,
							address: external_data,
							length: byte_length >> 3,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case -1:
						viewDescriptor = {
							Ctor: DataView,
							address: external_data,
							length: byte_length,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case 11:
						if (typeof Float16Array !== "function") return envObject.setLastError(1);
						viewDescriptor = {
							Ctor: Float16Array,
							address: external_data,
							length: byte_length >> 1,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					case -2:
						if (!emnapiCtx.features.Buffer) throw emnapiCtx.createNotSupportBufferError("emnapi_create_memory_view", "");
						viewDescriptor = {
							Ctor: emnapiCtx.features.Buffer,
							address: external_data,
							length: byte_length,
							ownership: 1,
							runtimeAllocated: 0
						};
						break;
					default: return envObject.setLastError(1);
				}
				const Ctor = viewDescriptor.Ctor;
				const typedArray = typedarray_type === -2 ? emnapiExternalMemory.getBufferFrom()(wasmMemory.buffer, viewDescriptor.address, viewDescriptor.length) : new Ctor(wasmMemory.buffer, viewDescriptor.address, viewDescriptor.length);
				value = emnapiCtx.napiValueFromJsValue(typedArray);
				emnapiExternalMemory.wasmMemoryViewTable.set(typedArray, viewDescriptor);
				if (finalize_cb) {
					const status = napi_add_finalizer(env, value, external_data, finalize_cb, finalize_hint, 0);
					if (status === 10) {
						const err = envObject.lastException.deref();
						envObject.clearLastError();
						envObject.lastException.reset();
						throw err;
					} else if (status !== 0) return envObject.setLastError(status);
				}
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppp
		*/
		function emnapi_create_arraybuffer_copy(env, data, byte_length, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				data >>>= 0;
				byte_length >>>= 0;
				result >>>= 0;
				byte_length = byte_length >>> 0;
				let heap;
				if (byte_length > 0) {
					if (!data) return envObject.setLastError(1);
					heap = emnapiExternalMemory.getHEAPU8();
					if (data < 0 || data + byte_length > heap.byteLength) throw new RangeError("Memory out of range");
				}
				const arrayBuffer = new ArrayBuffer(byte_length);
				if (byte_length > 0) new Uint8Array(arrayBuffer).set(new Uint8Array(heap.buffer, data, byte_length));
				value = emnapiCtx.napiValueFromJsValue(arrayBuffer);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig i
		*/
		function emnapi_is_support_weakref() {
			return emnapiCtx.features.finalizer ? 1 : 0;
		}
		/**
		* @__sig i
		*/
		function emnapi_is_support_bigint() {
			return emnapiCtx.features.BigInt ? 1 : 0;
		}
		/**
		* @__sig i
		*/
		function emnapi_is_node_binding_available() {
			return emnapiNodeBinding ? 1 : 0;
		}
		/**
		* Synchronize data between the wasm memory and an ArrayBuffer / view.
		*
		* Note: when a non-shared wasm memory has grown, a view over the detached
		* old buffer is re-created over the current buffer through the intrinsic
		* base-class constructor, so for view inputs the returned view may be a
		* base-class instance (e.g. `Uint8Array` or `DataView`) instead of the
		* subclass that was passed in.
		*/
		function $emnapiSyncMemory(js_to_wasm, arrayBufferOrView, offset, len) {
			offset = offset ?? 0;
			offset = offset >>> 0;
			let view;
			if (emnapiExternalMemory.isArrayBuffer(arrayBufferOrView) || emnapiExternalMemory.isSharedArrayBuffer(arrayBufferOrView)) {
				const pointer = emnapiExternalMemory.getArrayBufferPointer(arrayBufferOrView, false).address;
				if (!pointer) throw new Error("Unknown ArrayBuffer address");
				const copyBytes = emnapiExternalMemory.copyBytesFrom(arrayBufferOrView, 0);
				if (typeof len !== "number" || len === -1 || len === 0xffffffff) len = Math.min(arrayBufferOrView.byteLength - offset, copyBytes);
				len = len >>> 0;
				if (len === 0) return arrayBufferOrView;
				view = new Uint8Array(arrayBufferOrView, offset, len);
				if (len > copyBytes) throw new RangeError("The range is larger than the wasm copy of the buffer");
				const wasmMemoryU8 = emnapiExternalMemory.getHEAPU8();
				if (!js_to_wasm) view.set(wasmMemoryU8.subarray(pointer, pointer + len));
				else wasmMemoryU8.set(view, pointer);
				return arrayBufferOrView;
			}
			if (ArrayBuffer.isView(arrayBufferOrView)) {
				const viewPointerInfo = emnapiExternalMemory.getViewPointer(arrayBufferOrView, false);
				const latestView = viewPointerInfo.view;
				const pointer = viewPointerInfo.address;
				if (!pointer) throw new Error("Unknown ArrayBuffer address");
				const copyBytes = emnapiExternalMemory.copyBytesFrom(emnapiExternalMemory.viewBuffer(latestView), emnapiExternalMemory.viewByteOffset(latestView));
				if (typeof len !== "number" || len === -1 || len === 0xffffffff) len = Math.min(latestView.byteLength - offset, copyBytes);
				len = len >>> 0;
				if (len === 0) return latestView;
				view = new Uint8Array(latestView.buffer, latestView.byteOffset + offset, len);
				if (len > copyBytes) throw new RangeError("The range is larger than the wasm copy of the buffer");
				const wasmMemoryU8 = emnapiExternalMemory.getHEAPU8();
				if (!js_to_wasm) view.set(wasmMemoryU8.subarray(pointer, pointer + len));
				else wasmMemoryU8.set(view, pointer);
				return latestView;
			}
			throw new TypeError("emnapiSyncMemory expect ArrayBuffer or ArrayBufferView as first parameter");
		}
		/**
		* @__sig ipippp
		*/
		function emnapi_sync_memory(env, js_to_wasm, arraybuffer_or_view, offset, len) {
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!arraybuffer_or_view) return envObject.setLastError(1);
				arraybuffer_or_view >>>= 0;
				offset >>>= 0;
				len >>>= 0;
				const id = GET_HEAP_DATA_VIEW().getUint32(arraybuffer_or_view, true);
				const jsValue = emnapiCtx.jsValueFromNapiValue(id);
				const isArrayBuffer = emnapiExternalMemory.isArrayBuffer(jsValue);
				const isDataView = jsValue instanceof DataView;
				if (!isArrayBuffer && !(ArrayBuffer.isView(jsValue) && !isDataView) && !isDataView && !emnapiExternalMemory.isSharedArrayBuffer(jsValue)) return envObject.setLastError(1);
				const ret = $emnapiSyncMemory(Boolean(js_to_wasm), jsValue, offset, len);
				if (jsValue !== ret) {
					arraybuffer_or_view >>>= 0;
					v = emnapiCtx.napiValueFromJsValue(ret);
					GET_HEAP_DATA_VIEW().setUint32(arraybuffer_or_view, v, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		function $emnapiGetMemoryAddress(arrayBufferOrView) {
			const isArrayBuffer = emnapiExternalMemory.isArrayBuffer(arrayBufferOrView);
			const isView = !isArrayBuffer && ArrayBuffer.isView(arrayBufferOrView);
			const isSharedArrayBuffer = !isArrayBuffer && !isView && emnapiExternalMemory.isSharedArrayBuffer(arrayBufferOrView);
			if (!isArrayBuffer && !isView && !isSharedArrayBuffer) throw new TypeError("emnapiGetMemoryAddress expect ArrayBuffer or ArrayBufferView as first parameter");
			let info;
			if (isArrayBuffer || isSharedArrayBuffer) info = emnapiExternalMemory.getArrayBufferPointer(arrayBufferOrView, false);
			else info = emnapiExternalMemory.getViewPointer(arrayBufferOrView, false);
			return {
				address: info.address,
				ownership: info.ownership,
				runtimeAllocated: info.runtimeAllocated
			};
		}
		/**
		* @__sig ipppp
		*/
		function emnapi_get_memory_address(env, arraybuffer_or_view, address, ownership, runtime_allocated) {
			let p, runtimeAllocated, ownershipOut;
			let info;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!arraybuffer_or_view) return envObject.setLastError(1);
				if (!address && !ownership && !runtime_allocated) return envObject.setLastError(1);
				info = $emnapiGetMemoryAddress(emnapiCtx.jsValueFromNapiValue(arraybuffer_or_view));
				p = info.address;
				if (address) {
					address >>>= 0;
					GET_HEAP_DATA_VIEW().setUint32(address, p, true);
				}
				if (ownership) {
					ownership >>>= 0;
					ownershipOut = info.ownership;
					GET_HEAP_DATA_VIEW().setInt32(ownership, ownershipOut, true);
				}
				if (runtime_allocated) {
					runtime_allocated >>>= 0;
					runtimeAllocated = info.runtimeAllocated;
					GET_HEAP_DATA_VIEW().setInt8(runtime_allocated, runtimeAllocated, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipp
		*/
		function emnapi_get_runtime_version(env, version) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!version) return envObject.setLastError(1);
			let runtimeVersion;
			try {
				runtimeVersion = emnapiCtx.getRuntimeVersions().version;
			} catch (_) {
				return envObject.setLastError(9);
			}
			const versions = runtimeVersion.split(".").map((n) => Number(n));
			version >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(version, versions[0], true);
			GET_HEAP_DATA_VIEW().setUint32(version + 4, versions[1], true);
			GET_HEAP_DATA_VIEW().setUint32(version + 8, versions[2], true);
			return envObject.clearLastError();
		}
		/**
		* Get the handle for an external SharedArrayBuffer.
		* Must be called on the emnapi main thread.
		* @__sig ippp
		*/
		function emnapi_get_external_sharedarraybuffer_handle(env, sharedarraybuffer, handle) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!sharedarraybuffer) return envObject.setLastError(1);
				if (!handle) return envObject.setLastError(1);
				handle >>>= 0;
				const jsValue = emnapiCtx.jsValueFromNapiValue(sharedarraybuffer);
				if (!emnapiExternalMemory.isSharedArrayBuffer(jsValue)) return envObject.setLastError(1);
				const metaPtr = emnapiExternalSAB.handleTable.get(jsValue);
				if (metaPtr === void 0) return envObject.setLastError(1);
				let p = metaPtr;
				GET_HEAP_DATA_VIEW().setUint32(handle, p, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* Acquire a reference to an external SharedArrayBuffer.
		* Can be called on any thread.
		* @__sig vp
		*/
		function emnapi_acquire_external_sharedarraybuffer(handle) {
			handle >>>= 0;
			Atomics.add(new Int32Array(wasmMemory.buffer, handle, 1), 0, 1);
		}
		/**
		* Release a reference to an external SharedArrayBuffer.
		* Can be called on any thread.
		* @__sig vp
		*/
		function emnapi_release_external_sharedarraybuffer(handle) {
			handle >>>= 0;
			emnapiExternalSAB.release(handle);
		}
		/**
		* Acquire a reference to an external SharedArrayBuffer on the current thread.
		* Can be called on any thread. Increments refcount and registers in
		* the current thread's FinalizationRegistry.
		* Exposed as Module.emnapiAcquireExternalSharedArrayBuffer (emscripten) or
		* addonModule.emnapi.acquireExternalSharedArrayBuffer (core).
		*/
		function $emnapiAcquireExternalSharedArrayBuffer(handle, sab) {
			if (sab != null && !emnapiExternalMemory.isSharedArrayBuffer(sab)) throw new TypeError("Expected a SharedArrayBuffer");
			if (!emnapiExternalSAB.registry) throw new Error("FinalizationRegistry is not supported in this environment");
			handle >>>= 0;
			const meta = emnapiExternalSAB.readMeta(handle);
			let external_data = meta.external_data;
			external_data >>>= 0;
			if (sab == null) {
				sab = new SharedArrayBuffer(meta.byte_length);
				new Uint8Array(sab).set(emnapiExternalMemory.getHEAPU8().subarray(external_data, external_data + meta.byte_length));
			} else if (emnapiExternalSAB.handleTable.has(sab)) return sab;
			Atomics.add(new Int32Array(wasmMemory.buffer, handle, 1), 0, 1);
			if (!emnapiExternalMemory.table.has(sab)) {
				if (external_data) emnapiExternalMemory.table.set(sab, {
					address: external_data,
					ownership: 1,
					runtimeAllocated: 0
				});
			}
			emnapiExternalSAB.handleTable.set(sab, handle);
			emnapiExternalSAB.registry.register(sab, handle);
			return sab;
		}
		var emnapiMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			$emnapiAcquireExternalSharedArrayBuffer,
			$emnapiGetMemoryAddress,
			$emnapiSyncMemory,
			emnapi_acquire_external_sharedarraybuffer,
			emnapi_create_arraybuffer_copy,
			emnapi_create_memory_view,
			emnapi_debug,
			emnapi_get_external_sharedarraybuffer_handle,
			emnapi_get_memory_address,
			emnapi_get_runtime_version,
			emnapi_is_node_binding_available,
			emnapi_is_support_bigint,
			emnapi_is_support_weakref,
			emnapi_release_external_sharedarraybuffer,
			emnapi_sync_memory
		});
		/**
		* @__sig ipp
		*/
		function napi_create_array(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const value = emnapiCtx.napiValueFromJsValue([]);
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_create_array_with_length(env, length, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			length >>>= 0;
			result >>>= 0;
			length = length >>> 0;
			const value = emnapiCtx.napiValueFromJsValue(new Array(length));
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		function emnapiCreateArrayBuffer(byte_length, data, shared) {
			byte_length >>>= 0;
			byte_length = byte_length >>> 0;
			const arrayBuffer = shared ? new SharedArrayBuffer(byte_length) : new ArrayBuffer(byte_length);
			if (data) {
				data >>>= 0;
				const p = emnapiExternalMemory.getArrayBufferPointer(arrayBuffer, true).address;
				GET_HEAP_DATA_VIEW().setUint32(data, p, true);
			}
			return arrayBuffer;
		}
		/**
		* @__sig ipppp
		*/
		function napi_create_arraybuffer(env, byte_length, data, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				result >>>= 0;
				const arrayBuffer = emnapiCreateArrayBuffer(byte_length, data, false);
				value = emnapiCtx.napiValueFromJsValue(arrayBuffer);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppp
		*/
		function node_api_create_sharedarraybuffer(env, byte_length, data, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				result >>>= 0;
				const arrayBuffer = emnapiCreateArrayBuffer(byte_length, data, true);
				value = emnapiCtx.napiValueFromJsValue(arrayBuffer);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipdp
		*/
		function napi_create_date(env, time, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(new Date(time));
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ippppp
		*/
		function napi_create_external(env, data, finalize_cb, finalize_hint, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!emnapiCtx.features.finalizer && finalize_cb) throw emnapiCtx.createNotSupportWeakRefError("napi_create_external", "Parameter \"finalize_cb\" must be 0(NULL)");
				value = emnapiCtx.getCurrentScope().addExternal(data);
				if (finalize_cb) emnapiCtx.createReferenceWithFinalizer(envObject, value, 0, 0, finalize_cb, data, finalize_hint);
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppppp
		*/
		function napi_create_external_arraybuffer(env, external_data, byte_length, finalize_cb, finalize_hint, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				byte_length >>>= 0;
				external_data >>>= 0;
				result >>>= 0;
				byte_length = byte_length >>> 0;
				if (!external_data) byte_length = 0;
				if (external_data + byte_length > wasmMemory.buffer.byteLength) throw new RangeError("Memory out of range");
				if (!emnapiCtx.features.finalizer && finalize_cb) throw emnapiCtx.createNotSupportWeakRefError("napi_create_external_arraybuffer", "Parameter \"finalize_cb\" must be 0(NULL)");
				const arrayBuffer = new ArrayBuffer(byte_length);
				if (byte_length === 0) try {
					emnapiExternalMemory.detachArrayBuffer(arrayBuffer, true);
				} catch (_) {}
				else {
					new Uint8Array(arrayBuffer).set(emnapiExternalMemory.getHEAPU8().subarray(external_data, external_data + byte_length));
					emnapiExternalMemory.table.set(arrayBuffer, {
						address: external_data,
						ownership: 1,
						runtimeAllocated: 0
					});
				}
				value = emnapiCtx.napiValueFromJsValue(arrayBuffer);
				if (finalize_cb) {
					const status = napi_add_finalizer(env, value, external_data, finalize_cb, finalize_hint, 0);
					if (status === 10) {
						const err = envObject.lastException.deref();
						envObject.clearLastError();
						envObject.lastException.reset();
						throw err;
					} else if (status !== 0) return envObject.setLastError(status);
				}
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppppp
		*/
		function node_api_create_external_sharedarraybuffer(env, external_data, byte_length, finalize_cb, finalize_hint, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				byte_length >>>= 0;
				external_data >>>= 0;
				result >>>= 0;
				byte_length = byte_length >>> 0;
				if (!external_data) byte_length = 0;
				if (external_data + byte_length > wasmMemory.buffer.byteLength) throw new RangeError("Memory out of range");
				if (!emnapiExternalSAB.registry && finalize_cb) throw emnapiCtx.createNotSupportWeakRefError("node_api_create_external_sharedarraybuffer", "Parameter \"finalize_cb\" must be 0(NULL)");
				const sharedArrayBuffer = new SharedArrayBuffer(byte_length);
				if (byte_length !== 0) {
					new Uint8Array(sharedArrayBuffer).set(emnapiExternalMemory.getHEAPU8().subarray(external_data, external_data + byte_length));
					emnapiExternalMemory.table.set(sharedArrayBuffer, {
						address: external_data,
						ownership: 1,
						runtimeAllocated: 0
					});
				}
				value = emnapiCtx.napiValueFromJsValue(sharedArrayBuffer);
				if (finalize_cb) {
					finalize_cb >>>= 0;
					finalize_hint >>>= 0;
					const metaPtr = emnapiExternalSAB.allocMeta(external_data, byte_length, finalize_cb, external_data, finalize_hint);
					emnapiExternalSAB.handleTable.set(sharedArrayBuffer, metaPtr);
					emnapiExternalSAB.registry.register(sharedArrayBuffer, metaPtr);
				}
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipp
		*/
		function napi_create_object(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const value = emnapiCtx.napiValueFromJsValue({});
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ipppppp
		*/
		function node_api_create_object_with_properties(env, prototype_or_null, property_names, property_values, property_count, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			property_count >>>= 0;
			property_count = property_count >>> 0;
			if (property_count > 0) {
				if (!property_names) return envObject.setLastError(1);
				if (!property_values) return envObject.setLastError(1);
			}
			const v8_prototype_or_null = prototype_or_null ? emnapiCtx.jsValueFromNapiValue(prototype_or_null) : null;
			const properties = {};
			property_names >>>= 0;
			property_values >>>= 0;
			for (let i = 0; i < property_count; i++) {
				const name_value = emnapiCtx.jsValueFromNapiValue(GET_HEAP_DATA_VIEW().getUint32(property_names + i * 4, true));
				if (!(typeof name_value === "string" || typeof name_value === "symbol")) return envObject.setLastError(4);
				properties[name_value] = {
					value: emnapiCtx.jsValueFromNapiValue(GET_HEAP_DATA_VIEW().getUint32(property_values + i * 4, true)),
					writable: true,
					enumerable: true,
					configurable: true
				};
			}
			let obj;
			try {
				obj = Object.defineProperties(Object.create(v8_prototype_or_null), properties);
			} catch (_) {
				return envObject.setLastError(9);
			}
			const value = emnapiCtx.napiValueFromJsValue(obj);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/**
		* @__sig ippp
		*/
		function napi_create_symbol(env, description, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			if (!description) {
				const value = emnapiCtx.napiValueFromJsValue(Symbol());
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			} else {
				const desc = emnapiCtx.jsValueFromNapiValue(description);
				if (typeof desc !== "string") return envObject.setLastError(3);
				const v = emnapiCtx.napiValueFromJsValue(Symbol(desc));
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			}
			return envObject.clearLastError();
		}
		/**
		* @__sig ipipppp
		*/
		function napi_create_typedarray(env, type, length, arraybuffer, byte_offset, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!arraybuffer) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const buffer = emnapiCtx.jsValueFromNapiValue(arraybuffer);
				byte_offset >>>= 0;
				length >>>= 0;
				const createTypedArray = function(envObject, Type, size_of_element, buffer, byte_offset, length) {
					byte_offset = byte_offset >>> 0;
					length = length >>> 0;
					if (size_of_element > 1) {
						if (byte_offset % size_of_element !== 0) {
							const err = /* @__PURE__ */ new RangeError(`start offset of ${Type.name ?? ""} should be a multiple of ${size_of_element}`);
							err.code = "ERR_NAPI_INVALID_TYPEDARRAY_ALIGNMENT";
							envObject.lastException.resetTo(err);
							return envObject.setLastError(9);
						}
					}
					if (length * size_of_element + byte_offset > buffer.byteLength) {
						const err = /* @__PURE__ */ new RangeError("Invalid typed array length");
						err.code = "ERR_NAPI_INVALID_TYPEDARRAY_LENGTH";
						envObject.lastException.resetTo(err);
						return envObject.setLastError(9);
					}
					const out = new Type(buffer, byte_offset, length);
					if (buffer === wasmMemory.buffer) {
						if (!emnapiExternalMemory.wasmMemoryViewTable.has(out)) emnapiExternalMemory.wasmMemoryViewTable.set(out, {
							Ctor: Type,
							address: byte_offset,
							length,
							ownership: 1,
							runtimeAllocated: 0
						});
					}
					result >>>= 0;
					value = emnapiCtx.napiValueFromJsValue(out);
					GET_HEAP_DATA_VIEW().setUint32(result, value, true);
					return 0;
				};
				if (emnapiExternalMemory.isArrayBuffer(buffer) || emnapiExternalMemory.isSharedArrayBuffer(buffer)) switch (type) {
					case 0: return createTypedArray(envObject, Int8Array, 1, buffer, byte_offset, length);
					case 1: return createTypedArray(envObject, Uint8Array, 1, buffer, byte_offset, length);
					case 2: return createTypedArray(envObject, Uint8ClampedArray, 1, buffer, byte_offset, length);
					case 3: return createTypedArray(envObject, Int16Array, 2, buffer, byte_offset, length);
					case 4: return createTypedArray(envObject, Uint16Array, 2, buffer, byte_offset, length);
					case 5: return createTypedArray(envObject, Int32Array, 4, buffer, byte_offset, length);
					case 6: return createTypedArray(envObject, Uint32Array, 4, buffer, byte_offset, length);
					case 7: return createTypedArray(envObject, Float32Array, 4, buffer, byte_offset, length);
					case 8: return createTypedArray(envObject, Float64Array, 8, buffer, byte_offset, length);
					case 9: return createTypedArray(envObject, BigInt64Array, 8, buffer, byte_offset, length);
					case 10: return createTypedArray(envObject, BigUint64Array, 8, buffer, byte_offset, length);
					case 11:
						if (typeof Float16Array !== "function") return envObject.setLastError(1);
						return createTypedArray(envObject, Float16Array, 2, buffer, byte_offset, length);
					default: return envObject.setLastError(1);
				}
				else return envObject.setLastError(1);
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__deps malloc
		* @__sig ippp
		*/
		function napi_create_buffer(env, size, data, result) {
			let value, pointer;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				const Buffer = emnapiCtx.features.Buffer;
				if (!Buffer) throw emnapiCtx.createNotSupportBufferError("napi_create_buffer", "");
				result >>>= 0;
				let buffer;
				size >>>= 0;
				size = size >>> 0;
				if (!data || size === 0) {
					buffer = Buffer.alloc(size);
					value = emnapiCtx.napiValueFromJsValue(buffer);
					GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				} else {
					pointer = _malloc(size);
					if (!pointer) throw new Error("Out of memory");
					pointer >>>= 0;
					emnapiExternalMemory.getHEAPU8().subarray(pointer, pointer + size).fill(0);
					const buffer = emnapiExternalMemory.getBufferFrom()(wasmMemory.buffer, pointer, size);
					const viewDescriptor = {
						Ctor: Buffer,
						address: pointer,
						length: size,
						ownership: emnapiExternalMemory.registry ? 0 : 1,
						runtimeAllocated: 1
					};
					emnapiExternalMemory.wasmMemoryViewTable.set(buffer, viewDescriptor);
					emnapiExternalMemory.registry?.register(viewDescriptor, pointer);
					value = emnapiCtx.napiValueFromJsValue(buffer);
					GET_HEAP_DATA_VIEW().setUint32(result, value, true);
					data >>>= 0;
					GET_HEAP_DATA_VIEW().setUint32(data, pointer, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ippppp
		*/
		function napi_create_buffer_copy(env, length, data, result_data, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				const Buffer = emnapiCtx.features.Buffer;
				if (!Buffer) throw emnapiCtx.createNotSupportBufferError("napi_create_buffer_copy", "");
				length >>>= 0;
				data >>>= 0;
				length = length >>> 0;
				let heap;
				if (length > 0) {
					if (!data) return envObject.setLastError(1);
					heap = emnapiExternalMemory.getHEAPU8();
					if (data < 0 || data + length > heap.byteLength) throw new RangeError("Memory out of range");
				}
				const arrayBuffer = new ArrayBuffer(length);
				if (length > 0) new Uint8Array(arrayBuffer).set(new Uint8Array(heap.buffer, data, length));
				const buffer = Buffer.from(arrayBuffer);
				if (result_data) {
					result_data >>>= 0;
					const p = length > 0 ? emnapiExternalMemory.getViewPointer(buffer, true).address : 0;
					GET_HEAP_DATA_VIEW().setUint32(result_data, p, true);
				}
				value = emnapiCtx.napiValueFromJsValue(buffer);
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppppp
		*/
		function napi_create_external_buffer(env, length, data, finalize_cb, finalize_hint, result) {
			return emnapi_create_memory_view(env, -2, data, length, finalize_cb, finalize_hint, result);
		}
		/**
		* @__sig ippppp
		*/
		function node_api_create_buffer_from_arraybuffer(env, arraybuffer, byte_offset, byte_length, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!arraybuffer) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				byte_offset >>>= 0;
				byte_length >>>= 0;
				byte_offset = byte_offset >>> 0;
				byte_length = byte_length >>> 0;
				const buffer = emnapiCtx.jsValueFromNapiValue(arraybuffer);
				if (!emnapiExternalMemory.isArrayBuffer(buffer)) return envObject.setLastError(1);
				if (byte_length + byte_offset > buffer.byteLength) {
					const err = /* @__PURE__ */ new RangeError("The byte offset + length is out of range");
					err.code = "ERR_OUT_OF_RANGE";
					throw err;
				}
				const Buffer = emnapiCtx.features.Buffer;
				if (!Buffer) throw emnapiCtx.createNotSupportBufferError("node_api_create_buffer_from_arraybuffer", "");
				const out = emnapiExternalMemory.getBufferFrom()(buffer, byte_offset, byte_length);
				if (buffer === wasmMemory.buffer) {
					if (!emnapiExternalMemory.wasmMemoryViewTable.has(out)) emnapiExternalMemory.wasmMemoryViewTable.set(out, {
						Ctor: Buffer,
						address: byte_offset,
						length: byte_length,
						ownership: 1,
						runtimeAllocated: 0
					});
				}
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(out);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ippppp
		*/
		function napi_create_dataview(env, byte_length, arraybuffer, byte_offset, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!arraybuffer) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				byte_length >>>= 0;
				byte_offset >>>= 0;
				byte_length = byte_length >>> 0;
				byte_offset = byte_offset >>> 0;
				const value = emnapiCtx.jsValueFromNapiValue(arraybuffer);
				const createDataview = (buffer) => {
					if (byte_length + byte_offset > buffer.byteLength) {
						const err = /* @__PURE__ */ new RangeError("byte_offset + byte_length should be less than or equal to the size in bytes of the array passed in");
						err.code = "ERR_NAPI_INVALID_DATAVIEW_ARGS";
						throw err;
					}
					const dataview = new DataView(buffer, byte_offset, byte_length);
					if (buffer === wasmMemory.buffer) {
						if (!emnapiExternalMemory.wasmMemoryViewTable.has(dataview)) emnapiExternalMemory.wasmMemoryViewTable.set(dataview, {
							Ctor: DataView,
							address: byte_offset,
							length: byte_length,
							ownership: 1,
							runtimeAllocated: 0
						});
					}
					result >>>= 0;
					let v = emnapiCtx.napiValueFromJsValue(dataview);
					GET_HEAP_DATA_VIEW().setUint32(result, v, true);
					return 0;
				};
				if (emnapiExternalMemory.isArrayBuffer(value) || emnapiExternalMemory.isSharedArrayBuffer(value)) return createDataview(value);
				else return envObject.setLastError(1);
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/**
		* @__sig ipppp
		*/
		function node_api_symbol_for(env, utf8description, length, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			length >>>= 0;
			utf8description >>>= 0;
			result >>>= 0;
			const autoLength = length === -1 || length === 0xffffffff;
			const sizelength = length >>> 0;
			if (length !== 0) {
				if (!utf8description) return envObject.setLastError(1);
			}
			if (!(autoLength || sizelength <= 0x7fffffff)) return envObject.setLastError(1);
			const descriptionString = emnapiString.UTF8ToString(utf8description, length);
			const value = emnapiCtx.napiValueFromJsValue(Symbol.for(descriptionString));
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		var createMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_create_array,
			napi_create_array_with_length,
			napi_create_arraybuffer,
			napi_create_buffer,
			napi_create_buffer_copy,
			napi_create_dataview,
			napi_create_date,
			napi_create_external,
			napi_create_external_arraybuffer,
			napi_create_external_buffer,
			napi_create_object,
			napi_create_symbol,
			napi_create_typedarray,
			node_api_create_buffer_from_arraybuffer,
			node_api_create_external_sharedarraybuffer,
			node_api_create_object_with_properties,
			node_api_create_sharedarraybuffer,
			node_api_symbol_for
		});
		/** @__sig ipip */
		function napi_get_boolean(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const v = value === 0 ? 4 : 5;
			GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_get_global(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, 6, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_get_null(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, 3, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_get_undefined(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, 2, true);
			return envObject.clearLastError();
		}
		var globalMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_get_boolean,
			napi_get_global,
			napi_get_null,
			napi_get_undefined
		});
		/** @__sig ipppp */
		function napi_set_instance_data(env, data, finalize_cb, finalize_hint) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			data >>>= 0;
			finalize_cb >>>= 0;
			finalize_hint >>>= 0;
			envObject.setInstanceData(data, finalize_cb, finalize_hint);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_get_instance_data(env, data) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!data) return envObject.setLastError(1);
			data >>>= 0;
			const value = envObject.getInstanceData();
			GET_HEAP_DATA_VIEW().setUint32(data, value, true);
			return envObject.clearLastError();
		}
		var envMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_get_instance_data,
			napi_set_instance_data
		});
		/** @__sig ipp */
		function napi_throw(env, error) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!error) return envObject.setLastError(1);
				envObject.lastException.resetTo(emnapiCtx.jsValueFromNapiValue(error));
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_throw_error(env, code, msg) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!msg) return envObject.setLastError(1);
				code >>>= 0;
				msg >>>= 0;
				const error = new Error(emnapiString.UTF8ToString(msg, -1));
				if (code) error.code = emnapiString.UTF8ToString(code, -1);
				envObject.lastException.resetTo(error);
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_throw_type_error(env, code, msg) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!msg) return envObject.setLastError(1);
				code >>>= 0;
				msg >>>= 0;
				const error = new TypeError(emnapiString.UTF8ToString(msg, -1));
				if (code) error.code = emnapiString.UTF8ToString(code, -1);
				envObject.lastException.resetTo(error);
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_throw_range_error(env, code, msg) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!msg) return envObject.setLastError(1);
				code >>>= 0;
				msg >>>= 0;
				const error = new RangeError(emnapiString.UTF8ToString(msg, -1));
				if (code) error.code = emnapiString.UTF8ToString(code, -1);
				envObject.lastException.resetTo(error);
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function node_api_throw_syntax_error(env, code, msg) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!msg) return envObject.setLastError(1);
				code >>>= 0;
				msg >>>= 0;
				const error = new SyntaxError(emnapiString.UTF8ToString(msg, -1));
				if (code) error.code = emnapiString.UTF8ToString(code, -1);
				envObject.lastException.resetTo(error);
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipp */
		function napi_is_exception_pending(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			const r = !envObject.lastException.isEmpty();
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r ? 1 : 0, true);
			return envObject.clearLastError();
		}
		/** @__sig ipppp */
		function napi_create_error(env, code, msg, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!msg) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const msgValue = emnapiCtx.jsValueFromNapiValue(msg);
			if (typeof msgValue !== "string") return envObject.setLastError(3);
			const error = new Error(msgValue);
			if (code) {
				const codeValue = emnapiCtx.jsValueFromNapiValue(code);
				if (typeof codeValue !== "string") return envObject.setLastError(3);
				error.code = codeValue;
			}
			result >>>= 0;
			const value = emnapiCtx.napiValueFromJsValue(error);
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/** @__sig ipppp */
		function napi_create_type_error(env, code, msg, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!msg) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const msgValue = emnapiCtx.jsValueFromNapiValue(msg);
			if (typeof msgValue !== "string") return envObject.setLastError(3);
			const error = new TypeError(msgValue);
			if (code) {
				const codeValue = emnapiCtx.jsValueFromNapiValue(code);
				if (typeof codeValue !== "string") return envObject.setLastError(3);
				error.code = codeValue;
			}
			result >>>= 0;
			const value = emnapiCtx.napiValueFromJsValue(error);
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/** @__sig ipppp */
		function napi_create_range_error(env, code, msg, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!msg) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const msgValue = emnapiCtx.jsValueFromNapiValue(msg);
			if (typeof msgValue !== "string") return envObject.setLastError(3);
			const error = new RangeError(msgValue);
			if (code) {
				const codeValue = emnapiCtx.jsValueFromNapiValue(code);
				if (typeof codeValue !== "string") return envObject.setLastError(3);
				error.code = codeValue;
			}
			result >>>= 0;
			const value = emnapiCtx.napiValueFromJsValue(error);
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/** @__sig ipppp */
		function node_api_create_syntax_error(env, code, msg, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!msg) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const msgValue = emnapiCtx.jsValueFromNapiValue(msg);
			if (typeof msgValue !== "string") return envObject.setLastError(3);
			const error = new SyntaxError(msgValue);
			if (code) {
				const codeValue = emnapiCtx.jsValueFromNapiValue(code);
				if (typeof codeValue !== "string") return envObject.setLastError(3);
				error.code = codeValue;
			}
			result >>>= 0;
			const value = emnapiCtx.napiValueFromJsValue(error);
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_get_and_clear_last_exception(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			if (envObject.lastException.isEmpty()) {
				GET_HEAP_DATA_VIEW().setUint32(result, 1, true);
				return envObject.clearLastError();
			} else {
				const err = envObject.lastException.deref();
				const value = emnapiCtx.napiValueFromJsValue(err);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				envObject.lastException.reset();
			}
			return envObject.clearLastError();
		}
		/** @__sig vpppp */
		function napi_fatal_error(location, location_len, message, message_len) {
			location >>>= 0;
			location_len >>>= 0;
			message >>>= 0;
			message_len >>>= 0;
			const locationStr = emnapiString.UTF8ToString(location, location_len);
			const messageStr = emnapiString.UTF8ToString(message, message_len);
			if (emnapiNodeBinding) emnapiNodeBinding.napi.fatalError(locationStr, messageStr);
			else abort("FATAL ERROR: " + locationStr + " " + messageStr);
		}
		/** @__sig ipp */
		function napi_fatal_exception(env, err) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!err) return envObject.setLastError(1);
				const error = emnapiCtx.jsValueFromNapiValue(err);
				try {
					envObject.triggerFatalException(error);
				} catch (_) {
					return envObject.setLastError(9);
				}
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		var errorMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_create_error,
			napi_create_range_error,
			napi_create_type_error,
			napi_fatal_error,
			napi_fatal_exception,
			napi_get_and_clear_last_exception,
			napi_is_exception_pending,
			napi_throw,
			napi_throw_error,
			napi_throw_range_error,
			napi_throw_type_error,
			node_api_create_syntax_error,
			node_api_throw_syntax_error
		});
		/** @__sig ippppp */
		function _emnapi_create_function(utf8name, length, cb, data, result) {
			length >>>= 0;
			const fresult = emnapiCreateFunction(emnapiEnv, utf8name, length, cb, data);
			if (fresult.status !== 0) return emnapiEnv.setLastError(fresult.status);
			const f = fresult.f;
			const value = emnapiCtx.napiValueFromJsValue(f);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return 0;
		}
		/** @__sig ipppppp */
		function napi_create_function(env, utf8name, length, cb, data, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!cb) return envObject.setLastError(1);
				return _emnapi_create_function(utf8name, length, cb, data, result);
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppppp */
		function napi_get_cb_info(env, cbinfo, argc, argv, this_arg, data) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!cbinfo) return envObject.setLastError(1);
			const cbinfoValue = emnapiCtx.getCallbackInfo(cbinfo);
			argc >>>= 0;
			argv >>>= 0;
			if (argv) {
				if (!argc) return envObject.setLastError(1);
				let argcValue = GET_HEAP_DATA_VIEW().getUint32(argc, true);
				argcValue >>>= 0;
				const len = cbinfoValue.args.length;
				const arrlen = argcValue < len ? argcValue : len;
				let i = 0;
				for (; i < arrlen; i++) {
					const argVal = emnapiCtx.napiValueFromJsValue(cbinfoValue.args[i]);
					GET_HEAP_DATA_VIEW().setUint32(argv + i * 4, argVal, true);
				}
				if (i < argcValue) for (; i < argcValue; i++) GET_HEAP_DATA_VIEW().setUint32(argv + i * 4, 1, true);
			}
			if (argc) GET_HEAP_DATA_VIEW().setUint32(argc, cbinfoValue.args.length, true);
			if (this_arg) {
				this_arg >>>= 0;
				const v = emnapiCtx.napiValueFromJsValue(cbinfoValue.thiz);
				GET_HEAP_DATA_VIEW().setUint32(this_arg, v, true);
			}
			if (data) {
				data >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(data, cbinfoValue.data, true);
			}
			return envObject.clearLastError();
		}
		/** @__sig ipppppp */
		function napi_call_function(env, recv, func, argc, argv, result) {
			let i = 0;
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!recv) return envObject.setLastError(1);
				argc >>>= 0;
				argv >>>= 0;
				result >>>= 0;
				argc = argc >>> 0;
				if (argc > 0) {
					if (!argv) return envObject.setLastError(1);
				}
				const v8recv = emnapiCtx.jsValueFromNapiValue(recv);
				if (!func) return envObject.setLastError(1);
				const v8func = emnapiCtx.jsValueFromNapiValue(func);
				if (typeof v8func !== "function") return envObject.setLastError(1);
				const args = [];
				for (; i < argc; i++) {
					const argVal = GET_HEAP_DATA_VIEW().getUint32(argv + i * 4, true);
					args.push(emnapiCtx.jsValueFromNapiValue(argVal));
				}
				const ret = v8func.apply(v8recv, args);
				if (result) {
					v = emnapiCtx.napiValueFromJsValue(ret);
					GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				}
				return envObject.clearLastError();
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippppp */
		function napi_new_instance(env, constructor, argc, argv, result) {
			let i;
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!constructor) return envObject.setLastError(1);
				argc >>>= 0;
				argv >>>= 0;
				result >>>= 0;
				argc = argc >>> 0;
				if (argc > 0) {
					if (!argv) return envObject.setLastError(1);
				}
				if (!result) return envObject.setLastError(1);
				const Ctor = emnapiCtx.jsValueFromNapiValue(constructor);
				if (typeof Ctor !== "function") return envObject.setLastError(1);
				let ret;
				if (emnapiCtx.features.Reflect) {
					const argList = Array(argc);
					for (i = 0; i < argc; i++) {
						const argVal = GET_HEAP_DATA_VIEW().getUint32(argv + i * 4, true);
						argList[i] = emnapiCtx.jsValueFromNapiValue(argVal);
					}
					ret = emnapiCtx.features.Reflect.construct(Ctor, argList, Ctor);
				} else {
					const args = Array(argc + 1);
					args[0] = void 0;
					for (i = 0; i < argc; i++) {
						const argVal = GET_HEAP_DATA_VIEW().getUint32(argv + i * 4, true);
						args[i + 1] = emnapiCtx.jsValueFromNapiValue(argVal);
					}
					ret = new (Ctor.bind.apply(Ctor, args))();
				}
				if (result) {
					v = emnapiCtx.napiValueFromJsValue(ret);
					GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_get_new_target(env, cbinfo, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!cbinfo) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			result >>>= 0;
			const { thiz, fn } = emnapiCtx.getCallbackInfo(cbinfo);
			const value = thiz == null || typeof fn !== "function" ? 0 : thiz instanceof fn ? emnapiCtx.napiValueFromJsValue(fn) : 0;
			GET_HEAP_DATA_VIEW().setUint32(result, value, true);
			return envObject.clearLastError();
		}
		var functionMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			_emnapi_create_function,
			napi_call_function,
			napi_create_function,
			napi_get_cb_info,
			napi_get_new_target,
			napi_new_instance
		});
		/** @__sig ipp */
		function napi_open_handle_scope(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			const scope = emnapiCtx.openScope(envObject);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, scope.id, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_close_handle_scope(env, scope) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!scope) return envObject.setLastError(1);
			if (envObject.openHandleScopes === 0) return 13;
			emnapiCtx.closeScope(envObject);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_open_escapable_handle_scope(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!result) return envObject.setLastError(1);
			const scope = emnapiCtx.openScope(envObject);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, scope.id, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_close_escapable_handle_scope(env, scope) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!scope) return envObject.setLastError(1);
			if (envObject.openHandleScopes === 0) return 13;
			emnapiCtx.closeScope(envObject);
			return envObject.clearLastError();
		}
		/** @__sig ipppp */
		function napi_escape_handle(env, scope, escapee, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!scope) return envObject.setLastError(1);
			if (!escapee) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const scopeObject = emnapiCtx.getHandleScope(scope);
			if (!scopeObject.escapeCalled()) {
				escapee >>>= 0;
				result >>>= 0;
				const value = scopeObject.escape(escapee);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return envObject.clearLastError();
			}
			return envObject.setLastError(12);
		}
		/** @__sig ippip */
		function napi_create_reference(env, value, initial_refcount, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			const type = typeof jsValue;
			if (envObject.moduleApiVersion < 10) {
				if (!(type === "object" && jsValue !== null || type === "function" || typeof jsValue === "symbol")) return envObject.setLastError(1);
			}
			const ref = emnapiCtx.createReference(envObject, value, initial_refcount >>> 0, 1);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, ref.id, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_delete_reference(env, ref) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!ref) return envObject.setLastError(1);
			emnapiCtx.getRef(ref).dispose();
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_reference_ref(env, ref, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!ref) return envObject.setLastError(1);
			const count = emnapiCtx.getRef(ref).ref();
			if (result) {
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(result, count, true);
			}
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_reference_unref(env, ref, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!ref) return envObject.setLastError(1);
			const reference = emnapiCtx.getRef(ref);
			if (reference.refcount() === 0) return envObject.setLastError(9);
			const count = reference.unref();
			if (result) {
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(result, count, true);
			}
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_get_reference_value(env, ref, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!ref) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const id = emnapiCtx.getRef(ref).get();
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, id, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_add_env_cleanup_hook(env, fun, arg) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!fun) return envObject.setLastError(1);
			fun >>>= 0;
			arg >>>= 0;
			emnapiCtx.addCleanupHook(envObject, fun, arg);
			return 0;
		}
		/** @__sig ippp */
		function napi_remove_env_cleanup_hook(env, fun, arg) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!fun) return envObject.setLastError(1);
			fun >>>= 0;
			arg >>>= 0;
			emnapiCtx.removeCleanupHook(envObject, fun, arg);
			return 0;
		}
		/** @__sig vp */
		function _emnapi_env_ref(env) {
			emnapiEnv.ref();
		}
		/** @__sig vp */
		function _emnapi_env_unref(env) {
			emnapiEnv.unref();
		}
		var lifeMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			_emnapi_env_ref,
			_emnapi_env_unref,
			napi_add_env_cleanup_hook,
			napi_close_escapable_handle_scope,
			napi_close_handle_scope,
			napi_create_reference,
			napi_delete_reference,
			napi_escape_handle,
			napi_get_reference_value,
			napi_open_escapable_handle_scope,
			napi_open_handle_scope,
			napi_reference_ref,
			napi_reference_unref,
			napi_remove_env_cleanup_hook
		});
		/** @__sig ippi */
		function _emnapi_get_filename(env, buf, len) {
			const filename = emnapiEnv.filename;
			if (!buf) return emnapiString.lengthBytesUTF8(filename);
			buf >>>= 0;
			return emnapiString.stringToUTF8(filename, buf, len);
		}
		var miscellaneousMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			_emnapi_get_filename
		});
		/** @__sig vppdp */
		function _emnapi_node_emit_async_init(async_resource, async_resource_name, trigger_async_id, result) {
			if (!emnapiNodeBinding) {
				if (result) {
					result >>>= 0;
					GET_HEAP_DATA_VIEW().setFloat64(result, 0, true);
					GET_HEAP_DATA_VIEW().setFloat64(result + 8, trigger_async_id, true);
				}
				return;
			}
			const resource = emnapiCtx.jsValueFromNapiValue(async_resource);
			const resource_name = emnapiCtx.jsValueFromNapiValue(async_resource_name);
			const asyncContext = emnapiNodeBinding.node.emitAsyncInit(resource, resource_name, trigger_async_id);
			const asyncId = asyncContext.asyncId;
			const triggerAsyncId = asyncContext.triggerAsyncId;
			if (result) {
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setFloat64(result, asyncId, true);
				GET_HEAP_DATA_VIEW().setFloat64(result + 8, triggerAsyncId, true);
			}
		}
		/** @__sig vdd */
		function _emnapi_node_emit_async_destroy(async_id, trigger_async_id) {
			if (!emnapiNodeBinding) return;
			emnapiNodeBinding.node.emitAsyncDestroy({
				asyncId: async_id,
				triggerAsyncId: trigger_async_id
			});
		}
		/** @__sig ipppppddp */
		function _emnapi_node_make_callback(env, async_resource, cb, argv, size, async_id, trigger_async_id, result) {
			let i = 0;
			let v;
			const resource = emnapiCtx.jsValueFromNapiValue(async_resource);
			const callback = emnapiCtx.jsValueFromNapiValue(cb);
			argv >>>= 0;
			size >>>= 0;
			size = size >>> 0;
			const arr = Array(size);
			for (; i < size; i++) {
				const argVal = GET_HEAP_DATA_VIEW().getUint32(argv + i * 4, true);
				arr[i] = emnapiCtx.jsValueFromNapiValue(argVal);
			}
			if (!emnapiNodeBinding) try {
				const ret = callback.apply(resource, arr);
				if (result) {
					result >>>= 0;
					const v = emnapiCtx.napiValueFromJsValue(ret);
					GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				}
				return 0;
			} catch (err) {
				emnapiCtx.isolate.throwException(err);
				return 9;
			}
			const ret = emnapiNodeBinding.node.makeCallback(resource, callback, arr, {
				asyncId: async_id,
				triggerAsyncId: trigger_async_id
			});
			if (result) {
				result >>>= 0;
				v = emnapiCtx.napiValueFromJsValue(ret);
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
			}
			return 0;
		}
		/** @__sig ippp */
		function _emnapi_async_init_js(async_resource, async_resource_name, result) {
			if (!emnapiNodeBinding) return 9;
			let resource;
			if (async_resource) resource = Object(emnapiCtx.jsValueFromNapiValue(async_resource));
			const name = emnapiCtx.jsValueFromNapiValue(async_resource_name);
			const ret = emnapiNodeBinding.napi.asyncInit(resource, name);
			if (ret.status !== 0) return ret.status;
			let numberValue = ret.value;
			if (!(numberValue >= BigInt(-1) * (BigInt(1) << BigInt(63)) && numberValue < BigInt(1) << BigInt(63))) {
				numberValue = numberValue & (BigInt(1) << BigInt(64)) - BigInt(1);
				if (numberValue >= BigInt(1) << BigInt(63)) numberValue = numberValue - (BigInt(1) << BigInt(64));
			}
			const low = Number(numberValue & BigInt(0xffffffff));
			const high = Number(numberValue >> BigInt(32));
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setInt32(result, low, true);
			GET_HEAP_DATA_VIEW().setInt32(result + 4, high, true);
			return 0;
		}
		/** @__sig ip */
		function _emnapi_async_destroy_js(async_context) {
			if (!emnapiNodeBinding) return 9;
			async_context >>>= 0;
			const low = GET_HEAP_DATA_VIEW().getInt32(async_context, true);
			const high = GET_HEAP_DATA_VIEW().getInt32(async_context + 4, true);
			const pointer = BigInt(low >>> 0) | BigInt(high) << BigInt(32);
			const ret = emnapiNodeBinding.napi.asyncDestroy(pointer);
			if (ret.status !== 0) return ret.status;
			return 0;
		}
		/** @__sig ipppp */
		function napi_open_callback_scope(env, ignored, async_context_handle, result) {
			throw new Error("napi_open_callback_scope has not been implemented yet");
		}
		/** @__sig ipp */
		function napi_close_callback_scope(env, scope) {
			throw new Error("napi_close_callback_scope has not been implemented yet");
		}
		/** @__sig ippppppp */
		function napi_make_callback(env, async_context, recv, func, argc, argv, result) {
			let i = 0;
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!emnapiNodeBinding) return envObject.setLastError(9);
				if (!recv) return envObject.setLastError(1);
				if (argc > 0) {
					if (!argv) return envObject.setLastError(1);
				}
				const v8recv = Object(emnapiCtx.jsValueFromNapiValue(recv));
				const v8func = emnapiCtx.jsValueFromNapiValue(func);
				if (typeof v8func !== "function") return envObject.setLastError(1);
				async_context >>>= 0;
				const low = GET_HEAP_DATA_VIEW().getInt32(async_context, true);
				const high = GET_HEAP_DATA_VIEW().getInt32(async_context + 4, true);
				const ctx = BigInt(low >>> 0) | BigInt(high) << BigInt(32);
				argv >>>= 0;
				argc >>>= 0;
				argc = argc >>> 0;
				const arr = Array(argc);
				for (; i < argc; i++) {
					const argVal = GET_HEAP_DATA_VIEW().getUint32(argv + i * 4, true);
					arr[i] = emnapiCtx.jsValueFromNapiValue(argVal);
				}
				const ret = emnapiNodeBinding.napi.makeCallback(ctx, v8recv, v8func, arr);
				if (ret.error) throw ret.error;
				if (ret.status !== 0) return envObject.setLastError(ret.status);
				if (result) {
					result >>>= 0;
					v = emnapiCtx.napiValueFromJsValue(ret.value);
					GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig vp */
		function _emnapi_env_check_gc_access(env) {
			emnapiEnv.checkGCAccess();
		}
		var nodeMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			_emnapi_async_destroy_js,
			_emnapi_async_init_js,
			_emnapi_env_check_gc_access,
			_emnapi_node_emit_async_destroy,
			_emnapi_node_emit_async_init,
			_emnapi_node_make_callback,
			napi_close_callback_scope,
			napi_make_callback,
			napi_open_callback_scope
		});
		/** @__sig ippp */
		function napi_create_promise(env, deferred, promise) {
			let deferredObjectId, value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!deferred) return envObject.setLastError(1);
				if (!promise) return envObject.setLastError(1);
				const resolver = emnapiCtx.createResolver();
				deferredObjectId = emnapiCtx.isolate.createReference(resolver).id;
				deferred >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(deferred, deferredObjectId, true);
				value = emnapiCtx.napiValueFromJsValue(resolver.promise);
				promise >>>= 0;
				GET_HEAP_DATA_VIEW().setUint32(promise, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_resolve_deferred(env, deferred, resolution) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!deferred) return envObject.setLastError(1);
				if (!resolution) return envObject.setLastError(1);
				const deferredRef = emnapiCtx.isolate.getRef(deferred);
				deferredRef.deref().resolve(emnapiCtx.jsValueFromNapiValue(resolution));
				deferredRef.dispose();
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_reject_deferred(env, deferred, resolution) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!deferred) return envObject.setLastError(1);
				if (!resolution) return envObject.setLastError(1);
				const deferredRef = emnapiCtx.isolate.getRef(deferred);
				deferredRef.deref().reject(emnapiCtx.jsValueFromNapiValue(resolution));
				deferredRef.dispose();
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_is_promise(env, value, is_promise) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!is_promise) return envObject.setLastError(1);
			const promise = emnapiCtx.jsValueFromNapiValue(value);
			is_promise >>>= 0;
			const r = promise instanceof Promise ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(is_promise, r, true);
			return envObject.clearLastError();
		}
		var promiseMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_create_promise,
			napi_is_promise,
			napi_reject_deferred,
			napi_resolve_deferred
		});
		/** @__sig ippiiip */
		function napi_get_all_property_names(env, object, key_mode, key_filter, key_conversion, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let obj;
				try {
					obj = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				if (key_mode !== 0 && key_mode !== 1) return envObject.setLastError(1);
				if (key_conversion !== 0 && key_conversion !== 1) return envObject.setLastError(1);
				const props = [];
				let names;
				let symbols;
				let i;
				let own = true;
				const integerIndiceRegex = /^(0|[1-9][0-9]*)$/;
				do {
					names = Object.getOwnPropertyNames(obj);
					symbols = Object.getOwnPropertySymbols(obj);
					for (i = 0; i < names.length; i++) props.push({
						name: integerIndiceRegex.test(names[i]) ? Number(names[i]) : names[i],
						desc: Object.getOwnPropertyDescriptor(obj, names[i]),
						own
					});
					for (i = 0; i < symbols.length; i++) props.push({
						name: symbols[i],
						desc: Object.getOwnPropertyDescriptor(obj, symbols[i]),
						own
					});
					if (key_mode === 1) break;
					obj = Object.getPrototypeOf(obj);
					own = false;
				} while (obj);
				const ret = [];
				const addName = function(ret, name, key_filter, conversion_mode) {
					if (ret.indexOf(name) !== -1) return;
					if (conversion_mode === 0) ret.push(name);
					else if (conversion_mode === 1) {
						const realName = typeof name === "number" ? String(name) : name;
						if (typeof realName === "string") {
							if (!(key_filter & 8)) ret.push(realName);
						} else ret.push(realName);
					}
				};
				for (i = 0; i < props.length; i++) {
					const prop = props[i];
					const name = prop.name;
					const desc = prop.desc;
					if (key_filter === 0) addName(ret, name, key_filter, key_conversion);
					else {
						if (key_filter & 8 && typeof name === "string") continue;
						if (key_filter & 16 && typeof name === "symbol") continue;
						let shouldAdd = true;
						switch (key_filter & 7) {
							case 1:
								shouldAdd = Boolean(desc.writable);
								break;
							case 2:
								shouldAdd = Boolean(desc.enumerable);
								break;
							case 3:
								shouldAdd = Boolean(desc.writable && desc.enumerable);
								break;
							case 4:
								shouldAdd = Boolean(desc.configurable);
								break;
							case 5:
								shouldAdd = Boolean(desc.configurable && desc.writable);
								break;
							case 6:
								shouldAdd = Boolean(desc.configurable && desc.enumerable);
								break;
							case 7: shouldAdd = Boolean(desc.configurable && desc.enumerable && desc.writable);
						}
						if (shouldAdd) addName(ret, name, key_filter, key_conversion);
					}
				}
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(ret);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_get_property_names(env, object, result) {
			return napi_get_all_property_names(env, object, 0, 18, 1, result);
		}
		/** @__sig ipppp */
		function napi_set_property(env, object, key, value) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!key) return envObject.setLastError(1);
				if (!value) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof jsValue;
				if (!(type === "object" && jsValue !== null || type === "function")) return envObject.setLastError(2);
				jsValue[emnapiCtx.jsValueFromNapiValue(key)] = emnapiCtx.jsValueFromNapiValue(value);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_has_property(env, object, key, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!key) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				result >>>= 0;
				r = emnapiCtx.jsValueFromNapiValue(key) in v ? 1 : 0;
				GET_HEAP_DATA_VIEW().setInt8(result, r, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_get_property(env, object, key, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!key) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(v[emnapiCtx.jsValueFromNapiValue(key)]);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_delete_property(env, object, key, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!key) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof jsValue;
				if (!(type === "object" && jsValue !== null || type === "function")) return envObject.setLastError(2);
				const propertyKey = emnapiCtx.jsValueFromNapiValue(key);
				if (emnapiCtx.features.Reflect) r = emnapiCtx.features.Reflect.deleteProperty(jsValue, propertyKey);
				else try {
					r = delete jsValue[propertyKey];
				} catch (_) {
					r = false;
				}
				if (result) {
					result >>>= 0;
					GET_HEAP_DATA_VIEW().setInt8(result, r ? 1 : 0, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_has_own_property(env, object, key, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!key) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type !== "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				const prop = emnapiCtx.jsValueFromNapiValue(key);
				if (typeof prop !== "string" && typeof prop !== "symbol") return envObject.setLastError(4);
				r = Object.prototype.hasOwnProperty.call(v, emnapiCtx.jsValueFromNapiValue(key));
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setInt8(result, r ? 1 : 0, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_set_named_property(env, object, cname, value) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof jsValue;
				if (!(type === "object" && jsValue !== null || type === "function")) return envObject.setLastError(2);
				if (!cname) return envObject.setLastError(1);
				cname >>>= 0;
				emnapiCtx.jsValueFromNapiValue(object)[emnapiString.UTF8ToString(cname, -1)] = emnapiCtx.jsValueFromNapiValue(value);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_has_named_property(env, object, utf8name, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				if (!utf8name) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				utf8name >>>= 0;
				result >>>= 0;
				r = emnapiString.UTF8ToString(utf8name, -1) in v;
				GET_HEAP_DATA_VIEW().setInt8(result, r ? 1 : 0, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_get_named_property(env, object, utf8name, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				if (!utf8name) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				utf8name >>>= 0;
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(v[emnapiString.UTF8ToString(utf8name, -1)]);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippip */
		function napi_set_element(env, object, index, value) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof jsValue;
				if (!(type === "object" && jsValue !== null || type === "function")) return envObject.setLastError(2);
				jsValue[index >>> 0] = emnapiCtx.jsValueFromNapiValue(value);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippip */
		function napi_has_element(env, object, index, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				let v;
				const type = typeof jsValue;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				result >>>= 0;
				r = index >>> 0 in v ? 1 : 0;
				GET_HEAP_DATA_VIEW().setInt8(result, r, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippip */
		function napi_get_element(env, object, index, result) {
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!result) return envObject.setLastError(1);
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				const type = typeof jsValue;
				let v;
				try {
					v = type === "object" && jsValue !== null || type === "function" ? jsValue : Object(jsValue);
				} catch (_) {
					return envObject.setLastError(2);
				}
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(v[index >>> 0]);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippip */
		function napi_delete_element(env, object, index, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!object) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof jsValue;
				if (!(type === "object" && jsValue !== null || type === "function")) return envObject.setLastError(2);
				if (emnapiCtx.features.Reflect) r = emnapiCtx.features.Reflect.deleteProperty(jsValue, index >>> 0);
				else try {
					r = delete jsValue[index >>> 0];
				} catch (_) {
					r = false;
				}
				if (result) {
					result >>>= 0;
					GET_HEAP_DATA_VIEW().setInt8(result, r ? 1 : 0, true);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_define_properties(env, object, property_count, properties) {
			let propPtr, attributes;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				properties >>>= 0;
				property_count >>>= 0;
				property_count = property_count >>> 0;
				if (property_count > 0) {
					if (!properties) return envObject.setLastError(1);
				}
				if (!object) return envObject.setLastError(1);
				const maybeObject = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof maybeObject;
				if (!(type === "object" && maybeObject !== null || type === "function")) return envObject.setLastError(2);
				let propertyName;
				for (let i = 0; i < property_count; i++) {
					propPtr = properties + i * 32;
					const utf8Name = GET_HEAP_DATA_VIEW().getUint32(propPtr, true);
					const name = GET_HEAP_DATA_VIEW().getUint32(propPtr + 4, true);
					const method = GET_HEAP_DATA_VIEW().getUint32(propPtr + 8, true);
					const getter = GET_HEAP_DATA_VIEW().getUint32(propPtr + 12, true);
					const setter = GET_HEAP_DATA_VIEW().getUint32(propPtr + 16, true);
					const value = GET_HEAP_DATA_VIEW().getUint32(propPtr + 20, true);
					attributes = GET_HEAP_DATA_VIEW().getInt32(propPtr + 24, true);
					attributes >>>= 0;
					const data = GET_HEAP_DATA_VIEW().getUint32(propPtr + 28, true);
					if (utf8Name) propertyName = emnapiString.UTF8ToString(utf8Name, -1);
					else {
						if (!name) return envObject.setLastError(4);
						propertyName = emnapiCtx.jsValueFromNapiValue(name);
						if (typeof propertyName !== "string" && typeof propertyName !== "symbol") return envObject.setLastError(4);
					}
					emnapiDefineProperty(envObject, maybeObject, propertyName, method, getter, setter, value, attributes, data);
				}
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipp */
		function napi_object_freeze(env, object) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!object) return envObject.setLastError(1);
				const maybeObject = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof maybeObject;
				if (!(type === "object" && maybeObject !== null || type === "function")) return envObject.setLastError(2);
				Object.freeze(maybeObject);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipp */
		function napi_object_seal(env, object) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!object) return envObject.setLastError(1);
				const maybeObject = emnapiCtx.jsValueFromNapiValue(object);
				const type = typeof maybeObject;
				if (!(type === "object" && maybeObject !== null || type === "function")) return envObject.setLastError(2);
				Object.seal(maybeObject);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		var propertyMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_define_properties,
			napi_delete_element,
			napi_delete_property,
			napi_get_all_property_names,
			napi_get_element,
			napi_get_named_property,
			napi_get_property,
			napi_get_property_names,
			napi_has_element,
			napi_has_named_property,
			napi_has_own_property,
			napi_has_property,
			napi_object_freeze,
			napi_object_seal,
			napi_set_element,
			napi_set_named_property,
			napi_set_property
		});
		/**
		* @__sig ippp
		*/
		function napi_run_script(env, script, result) {
			let status;
			let value;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!script) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const v8Script = emnapiCtx.jsValueFromNapiValue(script);
				if (typeof v8Script !== "string") return envObject.setLastError(3);
				const ret = emnapiCtx.jsValueFromNapiValue(6).eval(v8Script);
				result >>>= 0;
				value = emnapiCtx.napiValueFromJsValue(ret);
				GET_HEAP_DATA_VIEW().setUint32(result, value, true);
				status = 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
			return status;
		}
		var scriptMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_run_script
		});
		/** @__sig ippp */
		function napi_typeof(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const v = emnapiCtx.jsValueFromNapiValue(value);
			const type = typeof v;
			result >>>= 0;
			let r;
			if (type === "number") r = 3;
			else if (type === "bigint") r = 9;
			else if (type === "string") r = 4;
			else if (type === "function") r = 7;
			else if (emnapiCtx.isExternal(v)) r = 8;
			else if (type === "object" && v !== null) r = 6;
			else if (type === "boolean") r = 2;
			else if (type === "undefined") r = 0;
			else if (type === "symbol") r = 5;
			else if (v === null) r = 1;
			else return envObject.setLastError(1);
			GET_HEAP_DATA_VIEW().setInt32(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_coerce_to_bool(env, value, result) {
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				result >>>= 0;
				v = jsValue ? 5 : 4;
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_coerce_to_number(env, value, result) {
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				if (typeof jsValue === "bigint") throw new TypeError("Cannot convert a BigInt value to a number");
				result >>>= 0;
				v = emnapiCtx.napiValueFromJsValue(Number(jsValue));
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_coerce_to_object(env, value, result) {
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				if (jsValue == null) throw new TypeError("Cannot convert undefined or null to object");
				result >>>= 0;
				v = emnapiCtx.napiValueFromJsValue(Object(jsValue));
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_coerce_to_string(env, value, result) {
			let v;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!value) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const jsValue = emnapiCtx.jsValueFromNapiValue(value);
				if (typeof jsValue === "symbol") throw new TypeError("Cannot convert a Symbol value to a string");
				result >>>= 0;
				v = emnapiCtx.napiValueFromJsValue(String(jsValue));
				GET_HEAP_DATA_VIEW().setUint32(result, v, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipppp */
		function napi_instanceof(env, object, constructor, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!object) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				if (!constructor) return envObject.setLastError(1);
				result >>>= 0;
				GET_HEAP_DATA_VIEW().setInt8(result, 0, true);
				const ctor = emnapiCtx.jsValueFromNapiValue(constructor);
				if (typeof ctor !== "function") return envObject.setLastError(5);
				r = emnapiCtx.jsValueFromNapiValue(object) instanceof ctor ? 1 : 0;
				GET_HEAP_DATA_VIEW().setInt8(result, r, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ippp */
		function napi_is_array(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const jsValue = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = Array.isArray(jsValue) ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_arraybuffer(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const h = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = emnapiExternalMemory.isArrayBuffer(h) ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function node_api_is_sharedarraybuffer(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const h = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = emnapiExternalMemory.isSharedArrayBuffer(h) ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_date(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const h = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = h instanceof Date ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_error(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const val = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = val instanceof Error ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_typedarray(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const h = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = ArrayBuffer.isView(h) && !(h instanceof DataView) ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_buffer(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const h = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const Buffer = emnapiCtx.features.Buffer;
			const r = ArrayBuffer.isView(h) || typeof Buffer === "function" && Buffer.isBuffer(h) ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_dataview(env, value, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!value) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			const h = emnapiCtx.jsValueFromNapiValue(value);
			result >>>= 0;
			const r = h instanceof DataView ? 1 : 0;
			GET_HEAP_DATA_VIEW().setInt8(result, r, true);
			return envObject.clearLastError();
		}
		/** @__sig ipppp */
		function napi_strict_equals(env, lhs, rhs, result) {
			let r;
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!lhs) return envObject.setLastError(1);
				if (!rhs) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const lv = emnapiCtx.jsValueFromNapiValue(lhs);
				const rv = emnapiCtx.jsValueFromNapiValue(rhs);
				result >>>= 0;
				r = lv === rv ? 1 : 0;
				GET_HEAP_DATA_VIEW().setInt8(result, r, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		/** @__sig ipp */
		function napi_detach_arraybuffer(env, arraybuffer) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!arraybuffer) return envObject.setLastError(1);
			const value = emnapiCtx.jsValueFromNapiValue(arraybuffer);
			if (!emnapiExternalMemory.isArrayBuffer(value)) {
				if (emnapiExternalMemory.isSharedArrayBuffer(value)) return envObject.setLastError(20);
				return envObject.setLastError(19);
			}
			try {
				emnapiExternalMemory.detachArrayBuffer(value);
			} catch (_) {
				return envObject.setLastError(9);
			}
			return envObject.clearLastError();
		}
		/** @__sig ippp */
		function napi_is_detached_arraybuffer(env, arraybuffer, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			envObject.checkGCAccess();
			if (!envObject.lastException.isEmpty()) return envObject.setLastError(10);
			if (!envObject.canCallIntoJs()) return envObject.setLastError(envObject.moduleApiVersion >= 10 ? 23 : 10);
			envObject.clearLastError();
			try {
				if (!arraybuffer) return envObject.setLastError(1);
				if (!result) return envObject.setLastError(1);
				const h = emnapiCtx.jsValueFromNapiValue(arraybuffer);
				result >>>= 0;
				if (emnapiExternalMemory.isArrayBuffer(h) && emnapiExternalMemory.isDetachedArrayBuffer(h)) {
					GET_HEAP_DATA_VIEW().setInt8(result, 1, true);
					return 0;
				}
				GET_HEAP_DATA_VIEW().setInt8(result, 0, true);
				return 0;
			} catch (err) {
				envObject.lastException.resetTo(err);
				return envObject.setLastError(10);
			}
		}
		var valueOperationMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_coerce_to_bool,
			napi_coerce_to_number,
			napi_coerce_to_object,
			napi_coerce_to_string,
			napi_detach_arraybuffer,
			napi_instanceof,
			napi_is_array,
			napi_is_arraybuffer,
			napi_is_buffer,
			napi_is_dataview,
			napi_is_date,
			napi_is_detached_arraybuffer,
			napi_is_error,
			napi_is_typedarray,
			napi_strict_equals,
			napi_typeof,
			node_api_is_sharedarraybuffer
		});
		/** @__sig ipp */
		function napi_get_version(env, result) {
			if (!env) return 1;
			const envObject = emnapiEnv;
			if (!result) return envObject.setLastError(1);
			GET_HEAP_DATA_VIEW().setUint32(result, 10, true);
			return envObject.clearLastError();
		}
		var versionMod = /*#__PURE__*/ Object.freeze({
			__proto__: null,
			napi_get_version
		});
		emnapiExternalMemory.init();
		emnapiExternalSAB.init();
		emnapiString.init();
		PThread.init();
		addonModule.emnapi.syncMemory = $emnapiSyncMemory;
		addonModule.emnapi.getMemoryAddress = $emnapiGetMemoryAddress;
		addonModule.emnapi.acquireExternalSharedArrayBuffer = $emnapiAcquireExternalSharedArrayBuffer;
		function addImports(mod) {
			const keys = Object.keys(mod);
			for (let i = 0; i < keys.length; ++i) {
				const k = keys[i];
				if (k.indexOf("$") === 0) continue;
				if (k.indexOf("emnapi_") === 0) addonModule.imports.emnapi[k] = mod[k];
				else if (k.indexOf("_emnapi_") === 0 || k.indexOf("_v8_") === 0 || k === "napi_set_last_error" || k === "napi_clear_last_error") addonModule.imports.env[k] = mod[k];
				else addonModule.imports.napi[k] = mod[k];
			}
		}
		addImports(asyncMod);
		addImports(memoryMod);
		addImports(utilMod);
		addImports(convert2cMod);
		addImports(convert2napiMod);
		addImports(createMod);
		addImports(globalMod);
		addImports(wrapMod);
		addImports(envMod);
		addImports(emnapiMod);
		addImports(errorMod);
		addImports(functionMod);
		addImports(lifeMod);
		addImports(miscellaneousMod);
		addImports(nodeMod);
		addImports(promiseMod);
		addImports(propertyMod);
		addImports(scriptMod);
		addImports(valueOperationMod);
		addImports(versionMod);
		const pluginCtx = {
			emnapiString,
			emnapiExternalMemory
		};
		Object.keys(initMod).forEach((k) => {
			Object.defineProperty(pluginCtx, k, {
				get: () => initMod[k],
				enumerable: true,
				configurable: true
			});
		});
		Object.keys(nodeMod).forEach((k) => {
			Object.defineProperty(pluginCtx, k, {
				get: () => nodeMod[k],
				enumerable: true,
				configurable: true
			});
		});
		Object.keys(utilMod).forEach((k) => {
			Object.defineProperty(pluginCtx, k, {
				get: () => utilMod[k],
				enumerable: true,
				configurable: true
			});
		});
		addonModule.plugins = (options.plugins ?? []).map((plugin) => {
			if (typeof plugin === "function") return plugin(pluginCtx);
			if (typeof plugin === "object" && plugin !== null) return plugin;
			throw new TypeError("Invalid plugin");
		});
		addonModule.plugins.forEach((plugin) => {
			if (typeof plugin.importObject === "function") {
				const importObject = plugin.importObject(addonModule.imports);
				if (importObject) addonModule.imports = importObject;
			}
		});
		return addonModule;
	})();
}
const createNapiModule = createAddonModule;
function loadAddonModuleImpl(loadFn, userAddonModule, wasmInput, options, useLegacyPropertyName = false) {
	options = options ?? {};
	const getMemory = options.getMemory;
	const getTable = options.getTable;
	const beforeInit = options.beforeInit;
	if (getMemory != null && typeof getMemory !== "function") throw new TypeError("options.getMemory is not a function");
	if (getTable != null && typeof getTable !== "function") throw new TypeError("options.getTable is not a function");
	if (beforeInit != null && typeof beforeInit !== "function") throw new TypeError("options.beforeInit is not a function");
	let addonModule;
	const isLoad = typeof userAddonModule === "object" && userAddonModule !== null;
	if (isLoad) {
		if (userAddonModule.loaded) throw new Error(`${useLegacyPropertyName ? "napiModule" : "addonModule"} has already loaded`);
		addonModule = userAddonModule;
	} else addonModule = createAddonModule(options);
	const wasi = options.wasi;
	let wasiThreads;
	let importObject = {
		env: addonModule.imports.env,
		napi: addonModule.imports.napi,
		emnapi: addonModule.imports.emnapi
	};
	if (wasi) {
		wasiThreads = new WASIThreads(addonModule.childThread ? {
			wasi,
			childThread: true,
			postMessage: addonModule.postMessage
		} : {
			wasi,
			threadManager: addonModule.PThread,
			waitThreadStart: addonModule.waitThreadStart
		});
		Object.assign(importObject, typeof wasi.getImportObject === "function" ? wasi.getImportObject() : { wasi_snapshot_preview1: wasi.wasiImport });
		Object.assign(importObject, wasiThreads.getImportObject());
	}
	const overwriteImports = options.overwriteImports;
	if (typeof overwriteImports === "function") {
		const newImportObject = overwriteImports(importObject);
		if (typeof newImportObject === "object" && newImportObject !== null) importObject = newImportObject;
	}
	return loadFn(wasmInput, importObject, (err, source) => {
		if (err) throw err;
		const originalInstance = source.instance;
		let instance = originalInstance;
		const originalExports = originalInstance.exports;
		const exportMemory = "memory" in originalExports;
		const importMemory = "memory" in importObject.env;
		const memory = getMemory ? getMemory(originalExports) : exportMemory ? originalExports.memory : importMemory ? importObject.env.memory : void 0;
		if (!memory) throw new Error("memory is neither exported nor imported");
		const table = getTable ? getTable(originalExports) : originalExports.__indirect_function_table;
		if (wasi && !exportMemory) {
			const exports = Object.create(null);
			Object.assign(exports, originalExports, { memory });
			instance = { exports };
		}
		const module = source.module;
		if (wasi) instance = wasiThreads.initialize(instance, module, memory);
		else addonModule.PThread.setup(module, memory);
		const emnapiInit = () => {
			if (beforeInit) beforeInit({
				instance: originalInstance,
				module
			});
			addonModule.init({
				instance,
				module,
				memory,
				table
			});
			const ret = {
				instance: originalInstance,
				module,
				usedInstance: instance
			};
			if (!isLoad) {
				if (useLegacyPropertyName) ret.napiModule = addonModule;
				else ret.addonModule = addonModule;
			}
			return ret;
		};
		if (addonModule.PThread.shouldPreloadWorkers()) {
			if (loadFn === loadCallback) return addonModule.PThread.loadWasmModuleToAllWorkers().then(emnapiInit);
			const PThread = addonModule.PThread;
			const workers = PThread.unusedWorkers.slice();
			for (let i = 0; i < workers.length; ++i) {
				const worker = workers[i];
				if (!worker.whenLoaded) PThread.loadWasmModuleToWorker(worker).then(void 0, () => {});
			}
		}
		return emnapiInit();
	});
}
function loadCallback(wasmInput, importObject, callback) {
	return load(wasmInput, importObject).then((source) => {
		return callback(null, source);
	}, (err) => {
		return callback(err);
	});
}
function loadSyncCallback(wasmInput, importObject, callback) {
	let source;
	try {
		source = loadSync(wasmInput, importObject);
	} catch (err) {
		return callback(err);
	}
	return callback(null, source);
}
/** @public */
function loadAddon(addonModule, wasmInput, options) {
	if (typeof addonModule !== "object" || addonModule === null) throw new TypeError("Invalid addonModule");
	return loadAddonModuleImpl(loadCallback, addonModule, wasmInput, options);
}
/** @public */
function loadAddonSync(addonModule, wasmInput, options) {
	if (typeof addonModule !== "object" || addonModule === null) throw new TypeError("Invalid addonModule");
	return loadAddonModuleImpl(loadSyncCallback, addonModule, wasmInput, options);
}
/**
* @public
* @deprecated Use loadAddon instead. This API will be removed in 2.0.0-rc.
*/
function loadNapiModule(napiModule, wasmInput, options) {
	if (typeof napiModule !== "object" || napiModule === null) throw new TypeError("Invalid napiModule");
	return loadAddonModuleImpl(loadCallback, napiModule, wasmInput, options, true);
}
/**
* @public
* @deprecated Use loadAddonSync instead. This API will be removed in 2.0.0-rc.
*/
function loadNapiModuleSync(napiModule, wasmInput, options) {
	if (typeof napiModule !== "object" || napiModule === null) throw new TypeError("Invalid napiModule");
	return loadAddonModuleImpl(loadSyncCallback, napiModule, wasmInput, options, true);
}
/** @public */
function instantiateAddon(wasmInput, options) {
	return loadAddonModuleImpl(loadCallback, void 0, wasmInput, options);
}
/** @public */
function instantiateAddonSync(wasmInput, options) {
	return loadAddonModuleImpl(loadSyncCallback, void 0, wasmInput, options);
}
/**
* @public
* @deprecated Use instantiateAddon instead. This API will be removed in 2.0.0-rc.
*/
function instantiateNapiModule$1(wasmInput, options) {
	return loadAddonModuleImpl(loadCallback, void 0, wasmInput, options, true);
}
/**
* @public
* @deprecated Use instantiateAddonSync instead. This API will be removed in 2.0.0-rc.
*/
function instantiateNapiModuleSync$1(wasmInput, options) {
	return loadAddonModuleImpl(loadSyncCallback, void 0, wasmInput, options, true);
}
/** @public */
var MessageHandler$1 = class extends ThreadMessageHandler {
	constructor(options) {
		if (typeof options.onLoad !== "function") throw new TypeError("options.onLoad is not a function");
		const userOnError = options.onError;
		super({
			...options,
			onError: (err, type) => {
				if (typeof userOnError === "function") userOnError(err, type);
				else throw err;
			}
		});
		this.addonModule = void 0;
		this.napiModule = void 0;
	}
	beforeReportError(_error, _type) {
		const emnapi_thread_crashed = this.instance?.exports.emnapi_thread_crashed;
		if (typeof emnapi_thread_crashed === "function") emnapi_thread_crashed();
	}
	instantiate(data) {
		const source = this.onLoad(data);
		if (typeof source.then === "function") return source.then((result) => {
			this.setAddonModule(result);
			return result;
		});
		this.setAddonModule(source);
		return source;
	}
	setAddonModule(source) {
		const addonModule = "addonModule" in source ? source.addonModule : source.napiModule;
		this.addonModule = addonModule;
		this.napiModule = addonModule;
	}
	handle(e) {
		super.handle(e);
		if (e?.data?.__emnapi__) {
			const type = e.data.__emnapi__.type;
			const payload = e.data.__emnapi__.payload;
			try {
				if (type === "async-worker-init") this.handleAfterLoad(e, () => {
					this.addonModule.initWorker(payload.arg, payload.func);
				});
			} catch (err) {
				this.reportError(err, "async-worker-init");
			}
		}
	}
};
const version$1 = "2.0.0-beta.6";
// ../../../node_modules/.store/@emnapi-runtime-npm-2.0.0-beta.6-40dbd84345/package/dist/emnapi.js
var emnapi_exports = /* @__PURE__ */ __exportAll({
	ArrayStore: () => ArrayStore,
	BaseArrayStore: () => BaseArrayStore,
	Context: () => Context,
	CountIdAllocator: () => CountIdAllocator,
	CountIdReuseAllocator: () => CountIdReuseAllocator,
	Disposable: () => Disposable,
	EmnapiError: () => EmnapiError,
	Env: () => Env,
	External: () => External,
	Finalizer: () => Finalizer,
	FunctionTemplate: () => FunctionTemplate,
	HandleScope: () => HandleScope,
	HandleStore: () => HandleStore,
	Isolate: () => Isolate,
	NAPI_VERSION_EXPERIMENTAL: () => NAPI_VERSION_EXPERIMENTAL,
	NODE_API_DEFAULT_MODULE_API_VERSION: () => 8,
	NODE_API_SUPPORTED_VERSION_MAX: () => 10,
	NODE_API_SUPPORTED_VERSION_MIN: () => 1,
	NodeEnv: () => NodeEnv,
	NotSupportBufferError: () => NotSupportBufferError,
	NotSupportWeakRefError: () => NotSupportWeakRefError,
	ObjectTemplate: () => ObjectTemplate,
	Persistent: () => Persistent,
	PersistentStore: () => PersistentStore,
	Private: () => Private,
	RefTracker: () => RefTracker,
	Reference: () => Reference,
	ReferenceOwnership: () => ReferenceOwnership,
	ReferenceWithData: () => ReferenceWithData,
	ReferenceWithFinalizer: () => ReferenceWithFinalizer,
	ScopeStore: () => ScopeStore,
	Signature: () => Signature,
	StrongRef: () => StrongRef,
	Template: () => Template,
	TrackedFinalizer: () => TrackedFinalizer,
	TryCatch: () => TryCatch,
	createContext: () => createContext$1,
	deletePrivate: () => deletePrivate,
	getDefaultContext: () => getDefaultContext$1,
	getDylinkMetadata: () => getDylinkMetadata,
	getExternalValue: () => getExternalValue,
	getInternalField: () => getInternalField,
	getPrivate: () => getPrivate,
	hasPrivate: () => hasPrivate,
	isExternal: () => isExternal,
	isReferenceType: () => isReferenceType,
	setInternalField: () => setInternalField,
	setPrivate: () => setPrivate,
	version: () => version
});
function detectFinalizer() {
	return typeof FinalizationRegistry !== "undefined" && typeof WeakRef !== "undefined";
}
const supportFinalizer = detectFinalizer();
function detectFeatures(features) {
	const supportNewFunction = (function() {
		let f;
		try {
			f = new Function();
		} catch (_) {
			return false;
		}
		return typeof f === "function";
	})();
	const canSetFunctionName = (function() {
		try {
			return Boolean(Object.getOwnPropertyDescriptor(Function.prototype, "name")?.configurable);
		} catch (_) {
			return false;
		}
	})();
	const weakSymbol = (function() {
		try {
			const sym = Symbol();
			new WeakRef(sym);
			(/* @__PURE__ */ new WeakMap()).set(sym, void 0);
		} catch (_) {
			return false;
		}
		return true;
	})();
	const _require = (function() {
		let nativeRequire;
		if (typeof __webpack_public_path__ !== "undefined") nativeRequire = (function() {
			return typeof __non_webpack_require__ !== "undefined" ? __non_webpack_require__ : void 0;
		})();
		else nativeRequire = (function() {
			return typeof __webpack_public_path__ !== "undefined" ? typeof __non_webpack_require__ !== "undefined" ? __non_webpack_require__ : void 0 : typeof __require !== "undefined" ? __require : void 0;
		})();
		return nativeRequire;
	})();
	function defaultGetGlobalThis() {
		if (typeof globalThis !== "undefined") return globalThis;
		let g = (function() {
			return this;
		})();
		if (!g && supportNewFunction) try {
			g = new Function("return this")();
		} catch (_) {}
		if (!g) {
			if (typeof __webpack_public_path__ === "undefined") {
				if (typeof global !== "undefined") return global;
			}
			if (typeof window !== "undefined") return window;
			if (typeof self !== "undefined") return self;
		}
		throw new Error("Unable to get globalThis");
	}
	function defaultWithResolvers() {
		let ok;
		let err;
		return {
			promise: new this((resolve, reject) => {
				ok = resolve;
				err = reject;
			}),
			resolve: ok,
			reject: err
		};
	}
	const getGlobalThis = features && "getGlobalThis" in features ? features.getGlobalThis ?? defaultGetGlobalThis : defaultGetGlobalThis;
	const withResolvers = features && "withResolvers" in features ? features.withResolvers ?? defaultWithResolvers : typeof Promise.withResolvers === "function" ? Promise.withResolvers : defaultWithResolvers;
	const getBuiltinModule = getGlobalThis?.().process?.getBuiltinModule ?? _require;
	const ret = {
		makeDynamicFunction: supportNewFunction ? (...args) => new Function(...args) : void 0,
		setFunctionName: canSetFunctionName ? (f, name) => {
			Object.defineProperty(f, "name", { value: name });
		} : void 0,
		Reflect: typeof Reflect === "object" ? Reflect : void 0,
		finalizer: detectFinalizer(),
		weakSymbol,
		BigInt: typeof BigInt !== "undefined" ? BigInt : void 0,
		MessageChannel: typeof MessageChannel === "function" ? MessageChannel : (function() {
			try {
				return getBuiltinModule("worker_threads").MessageChannel;
			} catch (_) {}
		})(),
		setImmediate: typeof setImmediate === "function" ? setImmediate.bind(getGlobalThis()) : function(callback) {
			if (typeof callback !== "function") throw new TypeError("The \"callback\" argument must be of type function");
			if (ret.MessageChannel) {
				let channel = new ret.MessageChannel();
				channel.port1.onmessage = function() {
					channel.port1.onmessage = null;
					channel = void 0;
					callback();
				};
				channel.port2.postMessage(null);
			} else setTimeout(callback, 0);
		},
		Buffer: typeof Buffer === "function" ? Buffer : (function() {
			try {
				return getBuiltinModule("buffer").Buffer;
			} catch (_) {}
		})(),
		...features,
		getGlobalThis,
		withResolvers
	};
	return ret;
}
function isReferenceType(v) {
	return typeof v === "object" && v !== null || typeof v === "function";
}
function isWebAssemblyModule(value) {
	if (typeof value !== "object" || value === null || typeof WebAssembly !== "object" || WebAssembly === null) return false;
	if (typeof WebAssembly.Module === "function") {
		if (typeof WebAssembly.Module.imports === "function") try {
			WebAssembly.Module.imports(value);
			return true;
		} catch (_) {
			return false;
		}
		return value instanceof WebAssembly.Module;
	}
	return false;
}
function getDylinkMetadata(binary) {
	let offset = 0;
	let end = 0;
	const decoder = new TextDecoder();
	function getU8() {
		return binary[offset++];
	}
	function getLEB() {
		let ret = 0;
		let mul = 1;
		while (1) {
			let byte = binary[offset++];
			ret += (byte & 127) * mul;
			mul *= 128;
			if (!(byte & 128)) break;
		}
		return ret;
	}
	function getString() {
		let len = getLEB();
		offset += len;
		return decoder.decode(binary.subarray(offset - len, offset));
	}
	function getStringList() {
		let count = getLEB();
		let rtn = [];
		while (count--) rtn.push(getString());
		return rtn;
	}
	function failIf(condition, message) {
		if (condition) throw new Error(message);
	}
	if (isWebAssemblyModule(binary)) {
		const dylinkSection = WebAssembly.Module.customSections(binary, "dylink.0");
		failIf(dylinkSection.length === 0, "need dylink section");
		binary = new Uint8Array(dylinkSection[0]);
		end = binary.length;
	} else {
		var int32View = new Uint32Array(new Uint8Array(binary.subarray(0, 24)).buffer);
		failIf(!(int32View[0] === 0x6d736100 || int32View[0] === 6386541), "need to see wasm magic number");
		failIf(binary[8] !== 0, "need the dylink section to be first");
		offset = 9;
		var section_size = getLEB();
		end = offset + section_size;
		failIf(getString() !== "dylink.0");
	}
	var customSection = {
		neededDynlibs: [],
		tlsExports: /* @__PURE__ */ new Set(),
		weakImports: /* @__PURE__ */ new Set(),
		runtimePaths: [],
		memorySize: 0,
		memoryAlign: 0,
		tableSize: 0,
		tableAlign: 0
	};
	var WASM_DYLINK_MEM_INFO = 1;
	var WASM_DYLINK_NEEDED = 2;
	var WASM_DYLINK_EXPORT_INFO = 3;
	var WASM_DYLINK_IMPORT_INFO = 4;
	var WASM_DYLINK_RUNTIME_PATH = 5;
	var WASM_SYMBOL_TLS = 256;
	var WASM_SYMBOL_BINDING_MASK = 3;
	var WASM_SYMBOL_BINDING_WEAK = 1;
	while (offset < end) {
		var subsectionType = getU8();
		var subsectionSize = getLEB();
		if (subsectionType === WASM_DYLINK_MEM_INFO) {
			customSection.memorySize = getLEB();
			customSection.memoryAlign = getLEB();
			customSection.tableSize = getLEB();
			customSection.tableAlign = getLEB();
		} else if (subsectionType === WASM_DYLINK_NEEDED) customSection.neededDynlibs = getStringList();
		else if (subsectionType === WASM_DYLINK_EXPORT_INFO) {
			let count = getLEB();
			while (count--) {
				let symname = getString();
				if (getLEB() & WASM_SYMBOL_TLS) customSection.tlsExports.add(symname);
			}
		} else if (subsectionType === WASM_DYLINK_IMPORT_INFO) {
			let count = getLEB();
			while (count--) {
				getString();
				let symname = getString();
				if ((getLEB() & WASM_SYMBOL_BINDING_MASK) === WASM_SYMBOL_BINDING_WEAK) customSection.weakImports.add(symname);
			}
		} else if (subsectionType === WASM_DYLINK_RUNTIME_PATH) customSection.runtimePaths = getStringList();
		else {
			console.error("unknown dylink.0 subsection:", subsectionType);
			offset += subsectionSize;
		}
	}
	var tableAlign = Math.pow(2, customSection.tableAlign);
	failIf(tableAlign !== 1, `invalid tableAlign ${tableAlign}`);
	failIf(offset !== end);
	return customSection;
}
const version = "2.0.0-beta.6";
const NAPI_VERSION_EXPERIMENTAL = 0x7fffffff;
const NODE_MODULE_VERSION = 137;
var Disposable = class {};
if (typeof Symbol.dispose === "symbol") Object.defineProperty(Disposable.prototype, Symbol.dispose, {
	value() {
		this.dispose();
	},
	writable: true,
	enumerable: false,
	configurable: true
});
var RefTracker = class extends Disposable {
	constructor() {
		super(...arguments);
		this._next = null;
		this._prev = null;
	}
	dispose() {}
	finalize() {}
	link(list) {
		this._prev = list;
		this._next = list._next;
		if (this._next !== null) this._next._prev = this;
		list._next = this;
	}
	unlink() {
		if (this._prev !== null) this._prev._next = this._next;
		if (this._next !== null) this._next._prev = this._prev;
		this._prev = null;
		this._next = null;
	}
	static finalizeAll(list) {
		while (list._next !== null) list._next.finalize();
	}
};
var Finalizer = class Finalizer {
	constructor(envObject, _finalizeCallback = 0, _finalizeData = 0, _finalizeHint = 0) {
		this.envObject = envObject;
		this._finalizeCallback = _finalizeCallback;
		this._finalizeData = _finalizeData;
		this._finalizeHint = _finalizeHint;
		this._ctx = envObject.ctx;
		this._makeDynCall_vppp = envObject.bridge.makeDynCall_vppp;
	}
	copy() {
		const newFina = Object.create(Finalizer.prototype);
		newFina.envObject = this.envObject;
		newFina._ctx = this._ctx;
		newFina._makeDynCall_vppp = this._makeDynCall_vppp;
		newFina._finalizeCallback = this._finalizeCallback;
		newFina._finalizeData = this._finalizeData;
		newFina._finalizeHint = this._finalizeHint;
		return newFina;
	}
	move(target) {
		target._finalizeCallback = this._finalizeCallback;
		target._finalizeData = this._finalizeData;
		target._finalizeHint = this._finalizeHint;
		target.envObject = this.envObject;
		target._ctx = this._ctx;
		target._makeDynCall_vppp = this._makeDynCall_vppp;
		this._finalizeCallback = 0;
		this._finalizeData = 0;
		this._finalizeHint = 0;
		this.dispose();
	}
	callback() {
		return this._finalizeCallback;
	}
	data() {
		return this._finalizeData;
	}
	hint() {
		return this._finalizeHint;
	}
	resetEnv() {
		this.envObject = void 0;
	}
	resetFinalizer() {
		this._finalizeCallback = 0;
		this._finalizeData = 0;
		this._finalizeHint = 0;
	}
	callFinalizer() {
		const finalize_callback = this._finalizeCallback;
		const finalize_data = this._finalizeData;
		const finalize_hint = this._finalizeHint;
		this.resetFinalizer();
		if (!finalize_callback) return;
		if (this._ctx?.isAborted()) return;
		const fini = Number(finalize_callback);
		if (!this.envObject) this._makeDynCall_vppp(fini)(0, finalize_data, finalize_hint);
		else this.envObject.callFinalizer(fini, finalize_data, finalize_hint);
	}
	dispose() {
		this.envObject = void 0;
		this._ctx = void 0;
		this._makeDynCall_vppp = void 0;
	}
};
var TrackedFinalizer = class TrackedFinalizer extends RefTracker {
	static create(envObject, finalize_callback, finalize_data, finalize_hint) {
		const finalizer = new TrackedFinalizer(envObject, finalize_callback, finalize_data, finalize_hint);
		finalizer.link(envObject.finalizing_reflist);
		return finalizer;
	}
	constructor(envObject, finalize_callback, finalize_data, finalize_hint) {
		super();
		this._finalizer = new Finalizer(envObject, finalize_callback, finalize_data, finalize_hint);
	}
	data() {
		return this._finalizer.data();
	}
	dispose() {
		if (!this._finalizer) return;
		this.unlink();
		this._finalizer.envObject.dequeueFinalizer(this);
		this._finalizer.dispose();
		this._finalizer = void 0;
		super.dispose();
	}
	finalize() {
		this.unlink();
		let error;
		let caught = false;
		try {
			this._finalizer.callFinalizer();
		} catch (err) {
			caught = true;
			error = err;
		}
		this.dispose();
		if (caught) throw error;
	}
};
var CountIdAllocator = class extends Disposable {
	constructor(initialNext = 1) {
		super();
		this.next = initialNext;
	}
	aquire() {
		return this.next++;
	}
	release(_) {}
	dispose() {}
};
var CountIdReuseAllocator = class extends CountIdAllocator {
	constructor() {
		super(...arguments);
		this._freeList = [];
		this._freeListHead = 0;
	}
	aquire() {
		if (this._freeListHead < this._freeList.length) {
			const id = this._freeList[this._freeListHead++];
			if (this._freeListHead === this._freeList.length) {
				this._freeList.length = 0;
				this._freeListHead = 0;
			}
			return id;
		}
		return super.aquire();
	}
	release(id) {
		if (this._freeListHead >= 1024 && this._freeListHead * 2 >= this._freeList.length) {
			this._freeList.splice(0, this._freeListHead);
			this._freeListHead = 0;
		}
		this._freeList.push(id);
	}
	dispose() {
		this._freeList.length = 0;
		this._freeListHead = 0;
		super.dispose();
	}
};
var BaseArrayStore = class extends Disposable {
	constructor(initialCapacity = 1) {
		super();
		this._values = [void 0];
		for (let i = 1; i < initialCapacity; i++) this._values.push(void 0);
	}
	assign(id, value) {
		this._values[id] = value;
		return value;
	}
	deref(id) {
		return this._values[id];
	}
	alloc(factory, ...args) {
		return factory(...args);
	}
	dealloc(id) {
		this._values[id] = void 0;
	}
	dispose() {
		this._values.forEach((_, i) => this.dealloc(i));
	}
};
var ArrayStore = class extends BaseArrayStore {
	constructor(initialCapacity = 4) {
		super(initialCapacity);
		this._allocator = new CountIdReuseAllocator(1);
	}
	insert(value) {
		const id = this._allocator.aquire();
		value.id = id;
		this._values[id] = value;
	}
	alloc(factory, ...args) {
		const value = factory(...args);
		this.insert(value);
		return value;
	}
	dealloc(id) {
		this._allocator.release(id);
		super.dealloc(id);
	}
};
var PersistentStore = class extends ArrayStore {
	constructor(initialCapacity = 4) {
		super(initialCapacity);
		this._recyleList = [];
		this._recyleListHead = 0;
	}
	markUnused(id) {
		this._recyleList.push(id);
	}
	recycle() {
		while (this._recyleListHead < this._recyleList.length) {
			const id = this._recyleList[this._recyleListHead++];
			if (this._recyleListHead === this._recyleList.length) {
				this._recyleList.length = 0;
				this._recyleListHead = 0;
			}
			this.deref(id).dispose();
		}
	}
};
var GlobalIdentityStore = class {
	constructor(isolate) {
		this._objects = /* @__PURE__ */ new WeakMap();
		this._primitives = /* @__PURE__ */ new Map();
		this._bySlot = /* @__PURE__ */ new Map();
		this._isolate = isolate;
	}
	acquire(value) {
		const objectLike = value !== null && (typeof value === "object" || typeof value === "function");
		const table = objectLike ? this._objects : this._primitives;
		let identity = table.get(value);
		if (identity?.retired) identity = void 0;
		if (!identity) {
			const reference = new Persistent(this._isolate, value);
			if (objectLike) reference.setWeak(void 0, () => {});
			identity = {
				reference,
				count: 0,
				pending: false,
				retired: false,
				objectLike,
				primitiveValue: objectLike ? void 0 : value
			};
			table.set(value, identity);
			this._bySlot.set(reference.slot(), identity);
		}
		identity.count++;
		identity.pending = false;
		return identity.reference.slot();
	}
	retain(slot) {
		const identity = this._bySlot.get(Number(slot));
		if (!identity || identity.retired) return;
		identity.count++;
		identity.pending = false;
	}
	release(slot) {
		const identity = this._bySlot.get(Number(slot));
		if (!identity || identity.retired || identity.count === 0) return;
		if (--identity.count !== 0 || identity.pending) return;
		identity.pending = true;
		Promise.resolve().then(() => {
			identity.pending = false;
			if (identity.count !== 0 || identity.retired) return;
			identity.retired = true;
			this._bySlot.delete(identity.reference.slot());
			if (!identity.objectLike) this._primitives.delete(identity.primitiveValue);
			identity.reference.dispose();
		});
	}
};
var StrongRef = class extends Disposable {
	constructor(value) {
		super();
		this._value = value;
	}
	deref() {
		return this._value;
	}
	dispose() {
		this._value = void 0;
	}
};
var Persistent = class Persistent extends Disposable {
	constructor(isolate, ...args) {
		super();
		this.id = 0;
		this._isolate = isolate;
		isolate.insertRef(this);
		this._slotId = 0x80000000 + this.id;
		this.setSlot(args.length === 0 ? void 0 : new StrongRef(args[0]));
	}
	dispose() {
		this.reset();
		this.deleteSlot();
		this._isolate.globalHandleStore.dealloc(this.id);
		this._isolate = void 0;
		this.id = 0;
	}
	copy() {
		const target = new Persistent(this._isolate);
		target._param = this._param;
		target._callback = this._callback;
		const ref = this.getSlot();
		if (ref instanceof StrongRef) target.setSlot(new StrongRef(ref.deref()));
		else if (ref instanceof WeakRef) {
			const value = ref.deref();
			if (value === void 0) target.setSlot(void 0);
			else {
				target.setSlot(new StrongRef(value));
				target.setWeak(this._param, this._callback);
			}
		} else target.setSlot(void 0);
		return target;
	}
	move(to) {
		if (this === to) return;
		to.reset();
		to._param = this._param;
		to._callback = this._callback;
		to._isolate = this._isolate;
		to.setSlot(this.getSlot());
		this.reset();
		this.setSlot(void 0);
	}
	slot() {
		return this._slotId;
	}
	getSlot() {
		return this._isolate.getRefSlotValue(this.slot());
	}
	setSlot(ref) {
		this._isolate.setRefSlotValue(this.slot(), ref);
	}
	deleteSlot() {
		this._isolate.deleteRefSlotValue(this.slot());
	}
	setWeak(param, callback) {
		const ref = this.getSlot();
		if (!supportFinalizer || ref === void 0 || ref instanceof WeakRef) return;
		const value = ref.deref();
		try {
			Persistent._registry.register(value, this, this);
			const weakRef = new WeakRef(value);
			ref.dispose();
			this.setSlot(weakRef);
			this._param = param;
			this._callback = callback;
		} catch (err) {
			if (typeof value === "symbol");
			else throw err;
		}
	}
	clearWeak() {
		const ref = this.getSlot();
		if (!supportFinalizer || ref === void 0) return;
		if (ref instanceof WeakRef) {
			try {
				Persistent._registry.unregister(this);
			} catch (_) {}
			this._param = void 0;
			this._callback = void 0;
			const value = ref.deref();
			if (value === void 0) this.setSlot(value);
			else this.setSlot(new StrongRef(value));
		}
	}
	reset() {
		if (supportFinalizer) try {
			Persistent._registry.unregister(this);
		} catch (_) {}
		this._param = void 0;
		this._callback = void 0;
		const ref = this.getSlot();
		if (ref instanceof StrongRef) ref.dispose();
		this.setSlot(void 0);
	}
	resetTo(value) {
		this.reset();
		this.setSlot(new StrongRef(value));
	}
	isEmpty() {
		return this.getSlot() === void 0;
	}
	deref() {
		const ref = this.getSlot();
		if (ref === void 0) return void 0;
		return ref.deref();
	}
};
Persistent._registry = supportFinalizer ? new FinalizationRegistry((value) => {
	value.setSlot(void 0);
	const callback = value._callback;
	const param = value._param;
	value._callback = void 0;
	value._param = void 0;
	if (typeof callback === "function") callback(param);
}) : void 0;
function handleThrow(envObject, value) {
	if (envObject.terminatedOrTerminating()) return;
	throw value;
}
var Env = class extends Disposable {
	constructor(ctx, store, bridge) {
		super();
		this.openHandleScopes = 0;
		this.instanceData = null;
		this.refs = 1;
		this.reflist = new RefTracker();
		this.finalizing_reflist = new RefTracker();
		this.pendingFinalizers = /* @__PURE__ */ new Set();
		this.inGcFinalizer = false;
		this._bindingMap = /* @__PURE__ */ new WeakMap();
		this.ctx = ctx;
		this.store = store;
		this.id = 0;
		this.store.insert(this);
		this.lastException = new Persistent(ctx.isolate);
		this.bridge = bridge;
		this.address = typeof bridge.address === "function" ? bridge.address() : bridge.address;
	}
	canCallIntoJs() {
		return true;
	}
	terminatedOrTerminating() {
		return !this.canCallIntoJs();
	}
	ref() {
		this.refs++;
	}
	unref() {
		this.refs--;
		if (this.refs === 0) this.dispose();
	}
	clearLastError() {
		this.bridge.setLastError(this.address, 0, 0, 0);
		return 0;
	}
	setLastError(error_code, engine_error_code = 0, engine_reserved = 0) {
		this.bridge.setLastError(this.address, error_code, engine_error_code, engine_reserved);
		return error_code;
	}
	callIntoModule(fn, handleException = handleThrow) {
		if (this.ctx.isAborted()) throw new Error("Context has been aborted");
		const openHandleScopesBefore = this.openHandleScopes;
		this.clearLastError();
		const r = fn(this);
		if (this.ctx.isAborted()) return r;
		if (openHandleScopesBefore !== this.openHandleScopes) this.bridge.abort("open_handle_scopes != open_handle_scopes_before");
		if (!this.lastException.isEmpty()) {
			const err = this.lastException.deref();
			this.lastException.reset();
			handleException(this, err);
		}
		return r;
	}
	invokeFinalizerFromGC(finalizer) {
		if (this.ctx.isAborted()) return;
		if (this.moduleApiVersion !== 0x7fffffff) this.enqueueFinalizer(finalizer);
		else {
			const saved = this.inGcFinalizer;
			this.inGcFinalizer = true;
			try {
				finalizer.finalize();
			} finally {
				this.inGcFinalizer = saved;
			}
		}
	}
	checkGCAccess() {
		if (this.moduleApiVersion === 0x7fffffff && this.inGcFinalizer) this.bridge.abort("Finalizer is calling a function that may affect GC state.\nThe finalizers are run directly from GC and must not affect GC state.\nUse `node_api_post_finalizer` from inside of the finalizer to work around this issue.\nIt schedules the call as a new task in the event loop.");
	}
	enqueueFinalizer(finalizer) {
		this.pendingFinalizers.add(finalizer);
	}
	dequeueFinalizer(finalizer) {
		this.pendingFinalizers.delete(finalizer);
	}
	deleteMe() {
		if (this.ctx.isAborted()) return;
		RefTracker.finalizeAll(this.finalizing_reflist);
		if (this.ctx.isAborted()) return;
		RefTracker.finalizeAll(this.reflist);
		this.lastException.reset();
		this.store.dealloc(this.id);
		if (this.ctx.isAborted()) return;
		this.bridge.deleteEnv(this.address);
	}
	dispose() {
		if (this.id === 0) return;
		this.deleteMe();
		this.finalizing_reflist.dispose();
		this.reflist.dispose();
		this.id = 0;
	}
	initObjectBinding(value) {
		const binding = {
			wrapped: 0,
			tag: null
		};
		this._bindingMap.set(value, binding);
		return binding;
	}
	getObjectBinding(value) {
		if (this._bindingMap.has(value)) return this._bindingMap.get(value);
		return this.initObjectBinding(value);
	}
	setInstanceData(data, finalize_cb, finalize_hint) {
		if (this.instanceData) this.instanceData.dispose();
		this.instanceData = TrackedFinalizer.create(this, finalize_cb, data, finalize_hint);
	}
	getInstanceData() {
		return this.instanceData ? this.instanceData.data() : 0;
	}
};
var NodeEnv = class extends Env {
	constructor(ctx, store, bridge) {
		super(ctx, store, bridge);
		this.destructing = false;
		this.finalizationScheduled = false;
		this.bridge = bridge;
	}
	deleteMe() {
		if (this.ctx.isAborted()) return;
		this.destructing = true;
		this.drainFinalizerQueue();
		if (this.ctx.isAborted()) return;
		super.deleteMe();
	}
	canCallIntoJs() {
		return super.canCallIntoJs() && this.ctx.canCallIntoJs();
	}
	triggerFatalException(err) {
		if (this.nodeBinding) this.nodeBinding.napi.fatalException(err);
		else if (typeof process === "object" && process !== null && typeof process._fatalException === "function") {
			if (!process._fatalException(err)) {
				console.error(err);
				process.exit(1);
			}
		} else throw err;
	}
	callbackIntoModule(enforceUncaughtExceptionPolicy, fn) {
		return this.callIntoModule(fn, (envObject, err) => {
			if (envObject.terminatedOrTerminating()) return;
			const hasProcess = typeof process === "object" && process !== null;
			const hasForceFlag = hasProcess ? Boolean(process.execArgv && process.execArgv.indexOf("--force-node-api-uncaught-exceptions-policy") !== -1) : false;
			if (envObject.moduleApiVersion < 10 && !hasForceFlag && !enforceUncaughtExceptionPolicy) {
				(hasProcess && typeof process.emitWarning === "function" ? process.emitWarning : function(warning, type, code) {
					if (warning instanceof Error) console.warn(warning.toString());
					else {
						const prefix = code ? `[${code}] ` : "";
						console.warn(`${prefix}${type || "Warning"}: ${warning}`);
					}
				})("Uncaught Node-API callback exception detected, please run node with option --force-node-api-uncaught-exceptions-policy=true to handle those exceptions properly.", "DeprecationWarning", "DEP0168");
				return;
			}
			envObject.triggerFatalException(err);
		});
	}
	callFinalizer(cb, data, hint) {
		this.callFinalizerInternal(1, cb, data, hint);
	}
	callFinalizerInternal(forceUncaught, cb, data, hint) {
		const f = this.bridge.makeDynCall_vppp(cb);
		const env = this.address;
		const scope = this.ctx.openScope(this);
		try {
			this.callbackIntoModule(Boolean(forceUncaught), () => {
				f(env, data, hint);
			});
		} finally {
			this.ctx.closeScope(this, scope);
		}
	}
	enqueueFinalizer(finalizer) {
		if (this.ctx.isAborted()) return;
		super.enqueueFinalizer(finalizer);
		if (!this.finalizationScheduled && !this.destructing) {
			let done = false;
			let cancelPending;
			const drain = () => {
				if (done) return;
				done = true;
				cancelPending?.();
				cancelPending = void 0;
				this.finalizationScheduled = false;
				if (this.ctx.isAborted()) return;
				this.unref();
				this.drainFinalizerQueue();
			};
			try {
				this.ctx.features.setImmediate(drain);
			} catch (_) {
				if (typeof queueMicrotask === "function") queueMicrotask(drain);
				else Promise.resolve().then(drain);
			}
			cancelPending = this.ctx.registerPendingTask(drain);
			this.finalizationScheduled = true;
			this.ref();
		}
	}
	drainFinalizerQueue() {
		if (this.ctx.isAborted()) return;
		for (const refTracker of this.pendingFinalizers) {
			this.pendingFinalizers.delete(refTracker);
			if (this.ctx.isAborted()) return;
			refTracker.finalize();
		}
	}
};
var EmnapiError = class EmnapiError extends Error {
	constructor(message) {
		super(message);
		const ErrorConstructor = new.target;
		const proto = ErrorConstructor.prototype;
		if (!(this instanceof EmnapiError)) {
			const setPrototypeOf = Object.setPrototypeOf;
			if (typeof setPrototypeOf === "function") setPrototypeOf.call(Object, this, proto);
			else this.__proto__ = proto;
			if (typeof Error.captureStackTrace === "function") Error.captureStackTrace(this, ErrorConstructor);
		}
	}
};
Object.defineProperty(EmnapiError.prototype, "name", {
	configurable: true,
	writable: true,
	value: "EmnapiError"
});
var NotSupportWeakRefError = class extends EmnapiError {
	constructor(api, message) {
		super(`${api}: The current runtime does not support "FinalizationRegistry" and "WeakRef".${message ? ` ${message}` : ""}`);
	}
};
Object.defineProperty(NotSupportWeakRefError.prototype, "name", {
	configurable: true,
	writable: true,
	value: "NotSupportWeakRefError"
});
var NotSupportBufferError = class extends EmnapiError {
	constructor(api, message) {
		super(`${api}: The current runtime does not support "Buffer". Consider using buffer polyfill to make sure \`globalThis.Buffer\` is defined.${message ? ` ${message}` : ""}`);
	}
};
Object.defineProperty(NotSupportBufferError.prototype, "name", {
	configurable: true,
	writable: true,
	value: "NotSupportBufferError"
});
var ReferenceOwnership;
(function(ReferenceOwnership) {
	ReferenceOwnership[ReferenceOwnership["kRuntime"] = 0] = "kRuntime";
	ReferenceOwnership[ReferenceOwnership["kUserland"] = 1] = "kUserland";
})(ReferenceOwnership || (ReferenceOwnership = {}));
function canBeHeldWeakly(value) {
	if (!value) return false;
	const type = typeof value;
	return type === "object" || type === "function" || type === "symbol";
}
var Reference = class Reference extends RefTracker {
	static weakCallback(ref) {
		ref.getPersistent().reset();
		ref.invokeFinalizerFromGC();
	}
	static create(ctx, envObject, handle_id, initialRefcount, ownership, _unused1, _unused2, _unused3) {
		const ref = new Reference(ctx, envObject, handle_id, initialRefcount, ownership);
		if (envObject) ref.link(envObject.reflist);
		return ref;
	}
	constructor(ctx, envObject, handle_id, initialRefcount, ownership) {
		super();
		this.envObject = envObject;
		this._refcount = initialRefcount;
		this._ownership = ownership;
		const value = envObject ? envObject.ctx.jsValueFromNapiValue(handle_id) : handle_id;
		this.canBeWeak = canBeHeldWeakly(value);
		this.ctx = ctx;
		this.id = new Persistent(ctx.isolate, value).id;
		ctx.refStore.set(this.id, this);
		if (initialRefcount === 0) this._setWeak();
	}
	getPersistent() {
		return this.ctx.isolate.getRef(this.id);
	}
	ref() {
		const persistent = this.getPersistent();
		if (persistent.isEmpty()) return 0;
		if (++this._refcount === 1 && this.canBeWeak) persistent.clearWeak();
		return this._refcount;
	}
	unref() {
		if (this.getPersistent().isEmpty() || this._refcount === 0) return 0;
		if (--this._refcount === 0) this._setWeak();
		return this._refcount;
	}
	deref() {
		return this.getPersistent().deref();
	}
	get() {
		const persistent = this.getPersistent();
		if (persistent.isEmpty()) return 0;
		return persistent.slot();
	}
	resetFinalizer() {}
	data() {
		return 0;
	}
	refcount() {
		return this._refcount;
	}
	ownership() {
		return this._ownership;
	}
	callUserFinalizer() {}
	invokeFinalizerFromGC() {
		this.finalize();
	}
	_setWeak() {
		this.setWeakWithData(this, Reference.weakCallback);
	}
	setWeakWithData(data, callback) {
		const persistent = this.getPersistent();
		if (this.canBeWeak) persistent.setWeak(data, callback);
		else persistent.reset();
	}
	clearWeak() {
		this.getPersistent().clearWeak();
	}
	finalize() {
		this.getPersistent().reset();
		const deleteMe = this._ownership === ReferenceOwnership.kRuntime;
		this.unlink();
		this.callUserFinalizer();
		if (deleteMe) this.dispose();
	}
	dispose() {
		if (this.id === 0) return;
		this.unlink();
		this.ctx.isolate.removeRef(this.id);
		this.ctx.refStore.delete(this.id);
		super.dispose();
		this.ctx = void 0;
		this.envObject = void 0;
		this.id = 0;
	}
};
var ReferenceWithData = class ReferenceWithData extends Reference {
	static create(ctx, envObject, value, initialRefcount, ownership, data) {
		const reference = new ReferenceWithData(ctx, envObject, value, initialRefcount, ownership, data);
		if (envObject) reference.link(envObject.reflist);
		return reference;
	}
	constructor(ctx, envObject, value, initialRefcount, ownership, data) {
		super(ctx, envObject, value, initialRefcount, ownership);
		this._data = data;
	}
	data() {
		return this._data;
	}
};
var ReferenceWithFinalizer = class ReferenceWithFinalizer extends Reference {
	static create(ctx, envObject, value, initialRefcount, ownership, finalize_callback, finalize_data, finalize_hint) {
		if (!envObject) throw new TypeError("envObject is required for ReferenceWithFinalizer");
		const reference = new ReferenceWithFinalizer(ctx, envObject, value, initialRefcount, ownership, finalize_callback, finalize_data, finalize_hint);
		reference.link(envObject.finalizing_reflist);
		return reference;
	}
	constructor(ctx, envObject, value, initialRefcount, ownership, finalize_callback, finalize_data, finalize_hint) {
		super(ctx, envObject, value, initialRefcount, ownership);
		this._finalizer = new Finalizer(envObject, finalize_callback, finalize_data, finalize_hint);
	}
	resetFinalizer() {
		this._finalizer.resetFinalizer();
	}
	data() {
		return this._finalizer.data();
	}
	callUserFinalizer() {
		this._finalizer.callFinalizer();
	}
	invokeFinalizerFromGC() {
		this._finalizer.envObject.invokeFinalizerFromGC(this);
	}
	dispose() {
		if (!this._finalizer) return;
		this._finalizer.envObject.dequeueFinalizer(this);
		this._finalizer.dispose();
		super.dispose();
		this._finalizer = void 0;
	}
};
var HandleStore = class HandleStore extends BaseArrayStore {
	constructor(features) {
		super(HandleStore.MIN_ID);
		this._features = features;
		this._allocator = new CountIdAllocator(HandleStore.MIN_ID);
		this.refValues = /* @__PURE__ */ new Map();
		this._values[2] = void 0;
		this._values[3] = null;
		this._values[4] = false;
		this._values[5] = true;
		this._values[6] = features.getGlobalThis();
		this._values[7] = "";
		const _erase = (start, end) => {
			for (let i = start; i < end; ++i) this.dealloc(i);
		};
		this._erase = this._features.finalizer ? this._features.weakSymbol ? (start, end, weak) => {
			if (!weak) _erase(start, end);
			else for (let i = start; i < end; ++i) {
				const value = this._values[i];
				const type = typeof value;
				if (type === "object" && value !== null || type === "function" || type === "symbol" && Symbol.keyFor(value) === void 0) this._values[i] = new WeakRef(value);
			}
		} : (start, end, weak) => {
			if (!weak) _erase(start, end);
			else for (let i = start; i < end; ++i) {
				const value = this._values[i];
				const type = typeof value;
				if (type === "object" && value !== null || type === "function") this._values[i] = new WeakRef(value);
			}
		} : _erase;
		this._deref = this._features.finalizer ? (id) => {
			id = Number(id);
			if (id < 0 || id > 0x7fffffff) {
				const ref = this.refValues.get(id >>> 0);
				if (ref === void 0) return void 0;
				return ref.deref();
			}
			const value = this._values[id];
			if (value instanceof WeakRef && this.isOutOfScope(id)) return value.deref();
			return value;
		} : (id) => {
			id = Number(id);
			if (id < 0 || id > 0x7fffffff) {
				const ref = this.refValues.get(id >>> 0);
				if (ref === void 0) return void 0;
				return ref.deref();
			}
			return this._values[id];
		};
	}
	isOutOfScope(id) {
		return id >= this._allocator.next;
	}
	deepDeref(id) {
		return this._deref(id);
	}
	push(value) {
		const next = this._allocator.aquire();
		this._values[next] = value;
		return next;
	}
	erase(start, end, weak) {
		this._allocator.next = start;
		this._erase(start, end, weak);
	}
	swap(a, b) {
		const values = this._values;
		const h = values[a];
		values[a] = values[b];
		values[b] = h;
	}
};
HandleStore.MIN_ID = 8;
const externalValue = /* @__PURE__ */ new WeakMap();
function isExternal(object) {
	return externalValue.has(object);
}
const External = (() => {
	function External(value) {
		Object.setPrototypeOf(this, null);
		externalValue.set(this, value);
	}
	External.prototype = null;
	return External;
})();
function getExternalValue(external) {
	if (!isExternal(external)) throw new TypeError("not external");
	return externalValue.get(external);
}
var HandleScope = class HandleScope extends Disposable {
	static create(parentScope, handleStore, start = parentScope?.end ?? 1, end = start) {
		return new HandleScope(parentScope, handleStore, start, end);
	}
	constructor(parentScope, handleStore, start = parentScope?.end ?? 1, end = start) {
		super();
		this._escapeCalled = false;
		this.handleStore = handleStore;
		this.id = 0;
		this.parent = parentScope;
		this.child = null;
		if (parentScope !== null) parentScope.child = this;
		this.start = start;
		this.end = end;
		this.callbackInfo = {
			thiz: void 0,
			holder: void 0,
			data: 0,
			args: void 0,
			fn: void 0
		};
	}
	reuse(parentScope) {
		this.start = this.end = parentScope.end;
		this._escapeCalled = false;
	}
	add(value) {
		const h = this.handleStore.push(value);
		this.end = h + 1;
		return h;
	}
	addExternal(data) {
		return this.add(new External(data));
	}
	dispose() {
		const weak = this.callbackInfo.fn === void 0;
		if (!weak) {
			this.callbackInfo.data = 0;
			this.callbackInfo.args = void 0;
			this.callbackInfo.thiz = void 0;
			this.callbackInfo.holder = void 0;
			this.callbackInfo.fn = void 0;
		}
		if (this.start === this.end) return;
		this.handleStore.erase(this.start, this.end, weak);
	}
	escape(handle) {
		if (handle < this.start || handle >= this.end) return handle;
		if (this._escapeCalled) return 0;
		this._escapeCalled = true;
		const id = this.start;
		this.handleStore.swap(handle, id);
		this.start++;
		this.parent.end++;
		return id;
	}
	escapeCalled() {
		return this._escapeCalled;
	}
};
var ScopeStore = class extends BaseArrayStore {
	constructor() {
		super();
		this._rootScope = new HandleScope(null, null, 1, HandleStore.MIN_ID);
		this.currentScope = this._rootScope;
	}
	openScope(handleStore) {
		const currentScope = this.currentScope;
		let scope = currentScope.child;
		if (scope) scope.reuse(currentScope);
		else {
			scope = new HandleScope(currentScope, handleStore);
			const id = currentScope.id + 1;
			scope.id = id;
			this._values[id] = scope;
		}
		this.currentScope = scope;
		return scope;
	}
	closeScope() {
		const scope = this.currentScope;
		this.currentScope = scope.parent;
		scope.dispose();
	}
	isEmpty() {
		return this.currentScope === this._rootScope;
	}
};
var TryCatch = class TryCatch {
	constructor(id) {
		this.id = 0;
		this._exception = void 0;
		this._caught = false;
		this._next = null;
		this.id = id;
		this._next = TryCatch.top;
		TryCatch.top = this;
		TryCatch._map.set(id, this);
	}
	static deref(id) {
		return this._map.get(id);
	}
	static pop() {
		const top = TryCatch.top;
		if (top) {
			TryCatch._map.delete(top.id);
			TryCatch.top = top._next;
			top._next = null;
			top.id = 0;
			top._exception = void 0;
			top._caught = false;
		}
	}
	isEmpty() {
		return !this._caught;
	}
	hasCaught() {
		return this._caught;
	}
	exception() {
		return this._exception;
	}
	rethrow(ctx) {
		if (this._caught) {
			const e = this.extractException();
			ctx.setLastException(e);
			return e;
		}
	}
	setError(err) {
		this._caught = true;
		this._exception = err;
	}
	reset() {
		this._caught = false;
		this._exception = void 0;
	}
	extractException() {
		const e = this._exception;
		this.reset();
		return e;
	}
};
TryCatch.top = null;
TryCatch._map = /* @__PURE__ */ new Map();
var PropertyAttribute;
(function(PropertyAttribute) {
	PropertyAttribute[PropertyAttribute["None"] = 0] = "None";
	PropertyAttribute[PropertyAttribute["ReadOnly"] = 1] = "ReadOnly";
	PropertyAttribute[PropertyAttribute["DontEnum"] = 2] = "DontEnum";
	PropertyAttribute[PropertyAttribute["DontDelete"] = 4] = "DontDelete";
})(PropertyAttribute || (PropertyAttribute = {}));
var Template = class Template {
	constructor(ctx) {
		this._properties = /* @__PURE__ */ new Map();
		this.ctx = ctx;
	}
	set(name, value, attr) {
		this._properties.set(name, [value, attr]);
	}
	_addPropertiesToInstance(instance) {
		this._properties.forEach((property, name) => {
			const [v, attr] = property;
			if (v instanceof Template) {
				if ("newInstance" in v) Object.defineProperty(instance, name, {
					value: v.newInstance(6),
					writable: !(attr & 1),
					enumerable: !(attr & 2),
					configurable: !(attr & 4)
				});
				else if ("getFunction" in v) Object.defineProperty(instance, name, {
					value: v.getFunction(),
					writable: !(attr & 1),
					enumerable: !(attr & 2),
					configurable: !(attr & 4)
				});
			} else Object.defineProperty(instance, name, {
				value: v,
				writable: !(attr & 1),
				enumerable: !(attr & 2),
				configurable: !(attr & 4)
			});
		});
	}
};
function findHolder(obj, target) {
	let value = obj;
	while (value != null) {
		const keys = Reflect.ownKeys(value);
		for (let i = 0; i < keys.length; i++) {
			const key = keys[i];
			const desc = Object.getOwnPropertyDescriptor(value, key);
			if (desc && (desc.value === target || desc.get === target || desc.set === target)) return value;
		}
		value = Object.getPrototypeOf(value);
	}
	return obj;
}
const internalField = /* @__PURE__ */ new WeakMap();
function getInternalFieldCount(instance) {
	return internalField.get(instance)?.length ?? 0;
}
function getInternalField(instance, index) {
	return internalField.get(instance)?.[index];
}
function setInternalField(instance, index, value) {
	let fields = internalField.get(instance);
	if (fields) fields[index] = value;
	else {
		fields = [];
		fields[index] = value;
		internalField.set(instance, fields);
	}
}
var ObjectTemplate = class extends Template {
	constructor(ctx, Ctor) {
		super(ctx);
		this.internalFieldCount = 0;
		this._accessors = /* @__PURE__ */ new Map();
		this._instances = /* @__PURE__ */ new WeakSet();
		this.Ctor = Ctor ?? Object;
	}
	setNativeDataProperty(name, getterWrap, setterWrap, getter, setter, data, attribute, getterSideEffectType, setterSideEffectType) {
		const config = this._createAccessorConfig(name, getterWrap, setterWrap, getter, setter, data, attribute, getterSideEffectType, setterSideEffectType);
		this._accessors.set(name, config);
	}
	setNativeDataPropertyOnInstance(instance, name, getterWrap, setterWrap, getter, setter, data, attribute, getterSideEffectType, setterSideEffectType) {
		const config = this._createAccessorConfig(name, getterWrap, setterWrap, getter, setter, data, attribute, getterSideEffectType, setterSideEffectType);
		this._instances.add(instance);
		this._defineAccessor(instance, config);
	}
	setInternalFieldCount(value) {
		this.internalFieldCount = value;
	}
	setNamedPropertyHandler(config) {
		this._namedPropertyHandler = config;
	}
	setIndexedPropertyHandler(config) {
		this._indexedPropertyHandler = config;
	}
	setCallAsFunctionHandler(config) {
		this._callAsFunctionHandler = config;
	}
	_createAccessorWrapper(type, config) {
		const { ctx } = this;
		const instances = this._instances;
		const resolveHolder = (receiver) => {
			let holder = receiver;
			while (holder != null && !instances.has(holder)) holder = Object.getPrototypeOf(holder);
			return holder || receiver;
		};
		function accessor(value) {
			if (type === "setter" && !instances.has(this)) {
				Object.defineProperty(this, config.name, {
					value,
					writable: !(config.attribute & 1),
					enumerable: !(config.attribute & 2),
					configurable: !(config.attribute & 4)
				});
				return;
			}
			const scope = ctx.openScope();
			const callbackInfo = scope.callbackInfo;
			let returnValue;
			try {
				callbackInfo.data = config.data;
				callbackInfo.args = type === "getter" ? [] : [value];
				callbackInfo.thiz = this;
				callbackInfo.holder = resolveHolder(this);
				callbackInfo.fn = accessor;
				const ret = type === "getter" ? config.getterWrap(ctx.napiValueFromJsValue(config.name), ctx.getCurrentScope().id, config.getter) : config.setterWrap(ctx.napiValueFromJsValue(config.name), ctx.napiValueFromJsValue(value), ctx.getCurrentScope().id, config.setter);
				returnValue = ret ? ctx.jsValueFromNapiValue(ret) : void 0;
			} catch (err) {
				ctx.throwException(err);
			}
			ctx.closeScope(scope);
			if (ctx.hasPendingException()) {
				if (TryCatch.top) TryCatch.top.setError(ctx.getAndClearLastException());
				else throw ctx.getAndClearLastException();
			}
			return returnValue;
		}
		return accessor;
	}
	applyToInstance(instance) {
		this._instances.add(instance);
		const fields = Array(this.internalFieldCount);
		internalField.set(instance, fields);
		this._addPropertiesToInstance(instance);
		this._accessors.forEach((config) => this._defineAccessor(instance, config));
		if (this._namedPropertyHandler || this._indexedPropertyHandler) {
			const proxy = this._createPropertyHandlerProxy(instance);
			this._instances.add(proxy);
			internalField.set(proxy, fields);
			return proxy;
		}
		return instance;
	}
	_createPropertyHandlerProxy(target) {
		const { ctx } = this;
		const configuredHandler = this._namedPropertyHandler || this._indexedPropertyHandler;
		const resolveHandler = (property) => {
			const index = typeof property === "string" && /^(?:0|[1-9]\d*)$/.test(property) ? Number(property) : void 0;
			if (index !== void 0 && index <= 0xfffffffe && this._indexedPropertyHandler) return {
				config: this._indexedPropertyHandler,
				index
			};
			if (typeof property === "string" && this._namedPropertyHandler) return { config: this._namedPropertyHandler };
		};
		const invoke = (config, property, receiver, holder, kind, value) => {
			const wrap = kind === "getter" ? config.getterWrap : kind === "setter" ? config.setterWrap : kind === "query" ? config.queryWrap : kind === "deleter" ? config.deleterWrap : config.enumeratorWrap;
			if (!wrap) return {
				intercepted: false,
				value: void 0
			};
			const scope = ctx.openScope();
			const callbackInfo = scope.callbackInfo;
			const trap = function() {};
			callbackInfo.data = config.data;
			callbackInfo.args = kind === "setter" ? [value] : [];
			callbackInfo.thiz = receiver;
			callbackInfo.holder = holder;
			callbackInfo.fn = trap;
			let result = 0;
			try {
				const propertyValue = typeof property === "number" ? property : ctx.napiValueFromJsValue(property);
				if (kind === "getter") result = wrap(propertyValue, scope.id, config.getter);
				else if (kind === "setter") result = wrap(propertyValue, ctx.napiValueFromJsValue(value), scope.id, config.setter);
				else if (kind === "query") result = wrap(propertyValue, scope.id, config.query);
				else if (kind === "deleter") result = wrap(propertyValue, scope.id, config.deleter);
				else result = wrap(scope.id, config.enumerator);
			} catch (err) {
				ctx.throwException(err);
			}
			const returnValue = result ? ctx.jsValueFromNapiValue(result) : void 0;
			ctx.closeScope(scope);
			if (ctx.hasPendingException()) {
				if (TryCatch.top) TryCatch.top.setError(ctx.getAndClearLastException());
				else throw ctx.getAndClearLastException();
			}
			return {
				intercepted: Number(result) !== 0,
				value: returnValue
			};
		};
		const getOwnPropertyDescriptor = (_target, property) => {
			const handler = resolveHandler(property);
			if (!handler || !handler.config.queryWrap) return Reflect.getOwnPropertyDescriptor(target, property);
			const result = invoke(handler.config, handler.index === void 0 ? String(property) : handler.index, target, target, "query");
			if (!result.intercepted) return Reflect.getOwnPropertyDescriptor(target, property);
			if (result.value === void 0) return void 0;
			const attr = Number(result.value);
			return {
				value: Reflect.get(target, property, target),
				writable: !(attr & 1),
				enumerable: !(attr & 2),
				configurable: !(attr & 4)
			};
		};
		let proxy;
		proxy = new Proxy(target, {
			get(_target, property, receiver) {
				const handler = resolveHandler(property);
				if (!handler || !handler.config.getterWrap) return Reflect.get(target, property, receiver);
				const result = invoke(handler.config, handler.index === void 0 ? String(property) : handler.index, receiver, target, "getter");
				return result.intercepted ? result.value : Reflect.get(target, property, receiver);
			},
			set(_target, property, value, receiver) {
				const handler = resolveHandler(property);
				if (!handler || !handler.config.setterWrap) return Reflect.set(target, property, value, receiver);
				return invoke(handler.config, handler.index === void 0 ? String(property) : handler.index, receiver, target, "setter", value).intercepted ? true : Reflect.set(target, property, value, receiver);
			},
			has(_target, property) {
				const handler = resolveHandler(property);
				if (!handler || !handler.config.queryWrap) return Reflect.has(target, property);
				const result = invoke(handler.config, handler.index === void 0 ? String(property) : handler.index, proxy, target, "query");
				return result.intercepted ? result.value !== void 0 : Reflect.has(target, property);
			},
			deleteProperty(_target, property) {
				const handler = resolveHandler(property);
				if (!handler || !handler.config.deleterWrap) return Reflect.deleteProperty(target, property);
				const result = invoke(handler.config, handler.index === void 0 ? String(property) : handler.index, proxy, target, "deleter");
				return result.intercepted ? Boolean(result.value) : Reflect.deleteProperty(target, property);
			},
			ownKeys(_target) {
				const handler = configuredHandler;
				if (!handler || !handler.enumeratorWrap) return Reflect.ownKeys(target);
				const result = invoke(handler, "", proxy, target, "enumerator");
				if (!Array.isArray(result.value)) return Reflect.ownKeys(target);
				const keys = result.value.map((key) => typeof key === "number" ? String(key) : key);
				for (const key of Reflect.ownKeys(target)) {
					const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
					if (descriptor && !descriptor.configurable && !keys.includes(key)) keys.push(key);
				}
				return keys;
			},
			getOwnPropertyDescriptor,
			defineProperty(_target, property, descriptor) {
				return Reflect.defineProperty(target, property, descriptor);
			}
		});
		return proxy;
	}
	_createAccessorConfig(name, getterWrap, setterWrap, getter, setter, data, attribute, getterSideEffectType, setterSideEffectType) {
		const config = {
			name,
			getterWrap,
			setterWrap,
			getter,
			setter,
			data,
			attribute,
			getterSideEffectType,
			setterSideEffectType,
			getterFunction: void 0,
			setterFunction: void 0
		};
		config.getterFunction = getter ? this._createAccessorWrapper("getter", config) : void 0;
		config.setterFunction = setter ? this._createAccessorWrapper("setter", config) : void 0;
		return config;
	}
	_defineAccessor(instance, config) {
		Object.defineProperty(instance, config.name, {
			get: config.getterFunction,
			set: config.setterFunction,
			enumerable: !(config.attribute & 2),
			configurable: !(config.attribute & 4)
		});
	}
	newInstance(_context) {
		const { ctx, Ctor } = this;
		let instance;
		if (this._callAsFunctionHandler) {
			const template = this;
			instance = function(...args) {
				const scope = ctx.openScope();
				const callbackInfo = scope.callbackInfo;
				callbackInfo.data = template._callAsFunctionHandler.data;
				callbackInfo.args = args;
				callbackInfo.thiz = this;
				callbackInfo.holder = this;
				callbackInfo.fn = instance;
				let ret = 0;
				try {
					ret = template._callAsFunctionHandler.callbackWrap(scope.id, template._callAsFunctionHandler.callback);
				} catch (err) {
					ctx.throwException(err);
				}
				const retNumber = typeof ret === "bigint" ? Number(ret) : ret;
				const returnValue = retNumber === 0 ? 0 : (() => {
					const value = ctx.jsValueFromNapiValue(ret);
					return value === void 0 && retNumber !== 1 && retNumber !== 2 ? retNumber >= 4294967296 || typeof ret === "bigint" ? Math.trunc(Number(ret) / 4294967296) : Number(ret) >> 1 : value;
				})();
				ctx.closeScope(scope);
				if (ctx.hasPendingException()) throw ctx.getAndClearLastException();
				return returnValue;
			};
		} else try {
			instance = new Ctor();
		} catch (err) {
			ctx.throwException(err);
		}
		this.applyToInstance(instance);
		return instance;
	}
};
var Signature = class {
	constructor(receiver) {
		this.receiver = receiver;
	}
};
var FunctionTemplate = class extends Template {
	constructor(ctx, callback, v8FunctionCallback, data, signature) {
		super(ctx);
		this.ctx = ctx;
		this.callback = callback;
		this.v8FunctionCallback = v8FunctionCallback;
		this.data = data;
		this.className = void 0;
		this.signature = signature;
		this.callHandler = void 0;
		this._cached = [void 0];
	}
	setCallHandler(config) {
		this.callHandler = config;
	}
	setClassName(name) {
		this.className = name;
	}
	instanceTemplate() {
		if (!this._instanceTemplate) this._instanceTemplate = new ObjectTemplate(this.ctx);
		return this._instanceTemplate;
	}
	prototypeTemplate() {
		if (!this._prototypeTemplate) this._prototypeTemplate = new ObjectTemplate(this.ctx);
		return this._prototypeTemplate;
	}
	getFunction() {
		if (this._cached[0]) return this._cached[0];
		const { ctx, callback, v8FunctionCallback, data, signature, _instanceTemplate } = this;
		const callHandler = this.callHandler;
		function _() {
			if (signature && signature.receiver) {
				const f = signature.receiver.getFunction();
				if (!(this instanceof f)) throw new TypeError("Illegal invocation");
			}
			const scope = ctx.openScope();
			const callbackInfo = scope.callbackInfo;
			let returnValue;
			try {
				const callbackThis = _instanceTemplate && this instanceof _ ? _instanceTemplate.applyToInstance(this) : this;
				callbackInfo.data = callHandler ? callHandler.data : data;
				callbackInfo.args = arguments;
				callbackInfo.thiz = callbackThis;
				callbackInfo.holder = signature ? callbackThis : findHolder(callbackThis, _) || callbackThis;
				callbackInfo.fn = _;
				const ret = callHandler ? callHandler.callbackWrap(ctx.getCurrentScope().id, callHandler.callback) : callback ? callback(ctx.getCurrentScope().id, v8FunctionCallback) : 0;
				if (callHandler) {
					const retNumber = typeof ret === "bigint" ? Number(ret) : ret;
					if (retNumber === 0) returnValue = 0;
					else {
						const value = ctx.jsValueFromNapiValue(ret);
						returnValue = value === void 0 && retNumber !== 1 && retNumber !== 2 ? retNumber >= 4294967296 || typeof ret === "bigint" ? Math.trunc(Number(ret) / 4294967296) : Number(ret) >> 1 : value;
					}
				} else returnValue = ret ? ctx.jsValueFromNapiValue(ret) : void 0;
			} catch (err) {
				if (err !== "unwind") ctx.throwException(err);
			} finally {
				ctx.closeScope(scope);
			}
			if (ctx.hasPendingException()) {
				if (TryCatch.top) TryCatch.top.setError(ctx.getAndClearLastException());
				else throw ctx.getAndClearLastException();
			}
			return returnValue;
		}
		if (typeof this.className === "string") this.ctx.features.setFunctionName?.(_, this.className);
		if (this._prototypeTemplate) this._prototypeTemplate.applyToInstance(_.prototype);
		this._addPropertiesToInstance(_);
		this._cached[0] = _;
		return _;
	}
};
const globalPrivateRegistry = /* @__PURE__ */ new Map();
const map = /* @__PURE__ */ new WeakMap();
var Private = class Private {
	constructor(name) {
		this._name = name;
	}
	name() {
		return this._name;
	}
	static forApi(name) {
		let privateInstance = globalPrivateRegistry.get(name);
		if (!privateInstance) {
			privateInstance = new Private(name);
			globalPrivateRegistry.set(name, privateInstance);
		}
		return privateInstance;
	}
};
function setPrivate(obj, key, value) {
	if (!(key instanceof Private)) throw new TypeError("Expected key to be an instance of Private");
	let m = map.get(key);
	if (!m) {
		m = /* @__PURE__ */ new WeakMap();
		map.set(key, m);
	}
	m.set(obj, value);
}
function getPrivate(obj, key) {
	if (!(key instanceof Private)) throw new TypeError("Expected key to be an instance of Private");
	const m = map.get(key);
	if (!m) return;
	return m.get(obj);
}
function hasPrivate(obj, key) {
	if (!(key instanceof Private)) throw new TypeError("Expected key to be an instance of Private");
	const m = map.get(key);
	if (!m) return false;
	return m.has(obj);
}
function deletePrivate(obj, key) {
	if (!(key instanceof Private)) throw new TypeError("Expected key to be an instance of Private");
	const m = map.get(key);
	if (!m || !m.has(obj)) return true;
	return m.delete(obj);
}
const kMaxReasonableBytes = BigInt(1) << BigInt(60);
const kMinReasonableBytes = -kMaxReasonableBytes;
var ExternalMemory = class {
	constructor(onChange) {
		this.total = BigInt(0);
		this.onChange = onChange ?? null;
	}
	adjust(changeInBytes) {
		changeInBytes = BigInt(changeInBytes);
		if (!(kMinReasonableBytes <= changeInBytes && changeInBytes < kMaxReasonableBytes)) throw new RangeError(`changeInBytes ${changeInBytes} is out of reasonable range`);
		const old = this.total;
		this.total += changeInBytes;
		const amount = this.total;
		const onChange = this.onChange;
		if (changeInBytes) onChange?.(amount, old, changeInBytes);
		return amount;
	}
};
var Isolate = class {
	constructor(options) {
		this.features = detectFeatures(options?.features);
		this._globalThis = this.features.getGlobalThis();
		this._scopeStore = new ScopeStore();
		this._handleStore = new HandleStore(this.features);
		this.globalHandleStore = new PersistentStore();
		this._globalIdentityStore = new GlobalIdentityStore(this);
		this._lastException = new Persistent(this);
		this._externalMemory = new ExternalMemory(options?.onExternalMemoryChange);
	}
	napiValueFromJsValue(value) {
		switch (value) {
			case void 0: return 2;
			case null: return 3;
			case false: return 4;
			case true: return 5;
			case "": return 7;
			case this._globalThis: return 6;
			default: return this._scopeStore.currentScope.add(value);
		}
	}
	jsValueFromNapiValue(napiValue) {
		return this._handleStore.deepDeref(napiValue);
	}
	deleteRefSlotValue(id) {
		this._handleStore.refValues.delete(Number(id));
	}
	getRefSlotValue(id) {
		return this._handleStore.refValues.get(Number(id));
	}
	setRefSlotValue(id, ref) {
		this._handleStore.refValues.set(Number(id), ref);
	}
	createReference(...args) {
		return new Persistent(this, ...args);
	}
	insertRef(persistent) {
		this.globalHandleStore.insert(persistent);
	}
	getRef(ref) {
		return this.globalHandleStore.deref(ref);
	}
	acquireGlobalValueIdentity(value) {
		return this._globalIdentityStore.acquire(value);
	}
	retainGlobalValueIdentity(slot) {
		this._globalIdentityStore.retain(slot);
	}
	releaseGlobalValueIdentity(slot) {
		this._globalIdentityStore.release(slot);
	}
	removeRef(ref, force = false) {
		if (force || this._scopeStore.isEmpty()) this.globalHandleStore.deref(ref)?.dispose();
		else this.globalHandleStore.markUnused(ref);
	}
	getTryCatch(address) {
		return TryCatch.deref(address);
	}
	pushTryCatch(address) {
		return new TryCatch(address);
	}
	popTryCatch(address) {
		if (address !== TryCatch.top?.id) throw new Error("TryCatch mismatch");
		return TryCatch.pop();
	}
	setLastException(err) {
		this._lastException.resetTo(err);
	}
	throwException(err) {
		if (TryCatch.top) TryCatch.top.setError(err);
		else this.setLastException(err);
		return err;
	}
	hasPendingException() {
		return !this._lastException.isEmpty();
	}
	getAndClearLastException() {
		const err = this._lastException.deref();
		this._lastException.reset();
		return err;
	}
	adjustAmountOfExternalAllocatedMemory(changeInBytes) {
		return this._externalMemory.adjust(changeInBytes);
	}
	createSignature(template) {
		return new Signature(template);
	}
	createObjectTemplate(constructor) {
		return new ObjectTemplate(this, constructor);
	}
	setInternalField(obj, index, value) {
		setInternalField(obj, index, value);
	}
	getInternalField(obj, index) {
		return getInternalField(obj, index);
	}
	getInternalFieldCount(obj) {
		return getInternalFieldCount(obj);
	}
	createFunctionTemplate(callback, v8FunctionCallback, data, signature) {
		return new FunctionTemplate(this, callback, v8FunctionCallback, data, signature);
	}
	isScopeEmpty() {
		return this._scopeStore.isEmpty();
	}
	getCurrentScope() {
		return this._scopeStore.currentScope;
	}
	openScope() {
		return this._scopeStore.openScope(this._handleStore);
	}
	closeScope(_scope) {
		this._scopeStore.closeScope();
		if (this.isScopeEmpty()) this.globalHandleStore.recycle();
	}
	getHandleScope(scope) {
		return this._scopeStore.deref(scope);
	}
	getCallbackInfo(info) {
		return this._scopeStore.deref(info).callbackInfo;
	}
	createExternal(data) {
		return new External(data);
	}
	getExternalValue(external) {
		return getExternalValue(external);
	}
	isExternal(value) {
		return isExternal(value);
	}
	createResolver() {
		return this.features.withResolvers.call(Promise);
	}
	createPrivate(name) {
		return new Private(name);
	}
	getOrCreateGlobalPrivate(name) {
		return Private.forApi(name);
	}
	setPrivate(obj, key, value) {
		return setPrivate(obj, key, value);
	}
	getPrivate(obj, key) {
		return getPrivate(obj, key);
	}
	hasPrivate(obj, key) {
		return hasPrivate(obj, key);
	}
	deletePrivate(obj, key) {
		return deletePrivate(obj, key);
	}
};
const callbackWrapper = (envObject, callback) => {
	const napiValue = envObject.callIntoModule(callback);
	return !napiValue ? void 0 : envObject.ctx.jsValueFromNapiValue(napiValue);
};
const withScope = (envObject, thiz, args, data, getFunction, wrapper, callback) => {
	const scope = envObject.ctx.openScope(envObject);
	const callbackInfo = scope.callbackInfo;
	callbackInfo.data = data;
	callbackInfo.args = args;
	callbackInfo.thiz = thiz;
	callbackInfo.fn = getFunction;
	try {
		return wrapper(envObject, callback);
	} catch (e) {
		if (e !== "unwind") throw e;
	} finally {
		envObject.ctx.closeScope(envObject, scope);
	}
};
var CleanupHookCallback = class {
	constructor(envObject, fn, arg) {
		this.envObject = envObject;
		this.fn = fn;
		this.arg = arg;
	}
};
var CleanupQueue = class CleanupQueue {
	constructor() {
		this._cleanupHooks = [];
	}
	empty() {
		return this._cleanupHooks.length === 0;
	}
	add(envObject, fn, arg) {
		if (this._cleanupHookIndex === void 0) {
			for (let i = 0; i < this._cleanupHooks.length; ++i) {
				const hook = this._cleanupHooks[i];
				if (hook.envObject === envObject && hook.fn === fn && hook.arg === arg) throw new Error("Can not add same fn and arg twice");
			}
			this._cleanupHooks.push(new CleanupHookCallback(envObject, fn, arg));
			if (this._cleanupHooks.length > CleanupQueue.INDEX_THRESHOLD) this._createIndex();
			return;
		}
		let envHooks = this._cleanupHookIndex.get(envObject);
		if (envHooks === void 0) {
			envHooks = /* @__PURE__ */ new Map();
			this._cleanupHookIndex.set(envObject, envHooks);
		}
		let args = envHooks.get(fn);
		if (args === void 0) {
			args = /* @__PURE__ */ new Set();
			envHooks.set(fn, args);
		} else if (args.has(arg)) throw new Error("Can not add same fn and arg twice");
		args.add(arg);
		this._cleanupHooks.push(new CleanupHookCallback(envObject, fn, arg));
	}
	remove(envObject, fn, arg) {
		for (let i = 0; i < this._cleanupHooks.length; ++i) {
			const hook = this._cleanupHooks[i];
			if (hook.envObject === envObject && hook.fn === fn && hook.arg === arg) {
				this._cleanupHooks.splice(i, 1);
				this._deleteIndex(hook);
				return;
			}
		}
	}
	drain() {
		const hooks = this._cleanupHooks.slice();
		for (let i = hooks.length - 1; i >= 0; --i) {
			const cb = hooks[i];
			if (cb.envObject.ctx.isAborted()) return;
			if (typeof cb.fn === "number") cb.envObject.bridge.makeDynCall_vp(cb.fn)(cb.arg);
			else cb.fn(cb.arg);
			if (cb.envObject.ctx.isAborted()) return;
			const lastIndex = this._cleanupHooks.length - 1;
			if (this._cleanupHooks[lastIndex] === cb) {
				this._cleanupHooks.pop();
				this._deleteIndex(cb);
			} else {
				const index = this._cleanupHooks.lastIndexOf(cb);
				if (index !== -1) {
					this._cleanupHooks.splice(index, 1);
					this._deleteIndex(cb);
				}
			}
		}
		if (this._cleanupHooks.length === 0) this._cleanupHookIndex = void 0;
	}
	_createIndex() {
		const index = /* @__PURE__ */ new WeakMap();
		for (let i = 0; i < this._cleanupHooks.length; ++i) {
			const hook = this._cleanupHooks[i];
			let envHooks = index.get(hook.envObject);
			if (envHooks === void 0) {
				envHooks = /* @__PURE__ */ new Map();
				index.set(hook.envObject, envHooks);
			}
			let args = envHooks.get(hook.fn);
			if (args === void 0) {
				args = /* @__PURE__ */ new Set();
				envHooks.set(hook.fn, args);
			}
			args.add(hook.arg);
		}
		this._cleanupHookIndex = index;
	}
	_deleteIndex(hook) {
		if (this._cleanupHookIndex === void 0) return;
		const envHooks = this._cleanupHookIndex.get(hook.envObject);
		const args = envHooks.get(hook.fn);
		args.delete(hook.arg);
		if (args.size === 0) envHooks.delete(hook.fn);
		if (envHooks.size === 0) this._cleanupHookIndex.delete(hook.envObject);
	}
	dispose() {
		this._cleanupHooks.length = 0;
		this._cleanupHookIndex = void 0;
	}
};
CleanupQueue.INDEX_THRESHOLD = 16;
var NodejsWaitingRequestCounter = class {
	constructor(MessageChannel) {
		this.refHandle = new MessageChannel().port1;
		this.count = 0;
	}
	increase() {
		if (this.count === 0) {
			if (this.refHandle.ref) this.refHandle.ref();
		}
		this.count++;
	}
	decrease() {
		if (this.count === 0) return;
		if (this.count === 1) {
			if (this.refHandle.unref) this.refHandle.unref();
		}
		this.count--;
	}
	abort() {
		this.count = 0;
		if (this.refHandle.unref) this.refHandle.unref();
		try {
			this.refHandle.close?.();
		} catch (_) {}
	}
};
var Context = class {
	constructor(options) {
		this._isAborted = false;
		this._isStopping = false;
		this._canCallIntoJs = true;
		this._suppressDestroy = false;
		this._pendingTasks = /* @__PURE__ */ new Set();
		this._activeTaskDepth = 0;
		this.envStore = new ArrayStore();
		this.refStore = /* @__PURE__ */ new Map();
		this.isolate = new Isolate(options);
		this.features = this.isolate.features;
		this.cleanupQueue = new CleanupQueue();
		if (typeof process === "object" && process !== null && typeof process.once === "function") {
			if (this.features.MessageChannel) this.refCounter = new NodejsWaitingRequestCounter(this.features.MessageChannel);
			if (options?.autoDestroy !== false) {
				const onBeforeExit = () => {
					this._beforeExitListener = void 0;
					if (!this._suppressDestroy) this.destroy();
				};
				this._beforeExitListener = onBeforeExit;
				process.once("beforeExit", onBeforeExit);
			}
		}
	}
	_removeBeforeExitListener() {
		const listener = this._beforeExitListener;
		if (listener !== void 0) {
			this._beforeExitListener = void 0;
			if (typeof process === "object" && process !== null && typeof process.removeListener === "function") process.removeListener("beforeExit", listener);
		}
	}
	getIsolate() {
		return this.isolate;
	}
	suppressDestroy() {
		this._suppressDestroy = true;
		this._removeBeforeExitListener();
	}
	getRuntimeVersions() {
		return {
			version,
			NODE_API_SUPPORTED_VERSION_MAX: 10,
			NAPI_VERSION_EXPERIMENTAL,
			NODE_API_DEFAULT_MODULE_API_VERSION: 8,
			NODE_MODULE_VERSION
		};
	}
	createNotSupportWeakRefError(api, message) {
		return new NotSupportWeakRefError(api, message);
	}
	createNotSupportBufferError(api, message) {
		return new NotSupportBufferError(api, message);
	}
	createReference(envObject, handle_id, initialRefcount, ownership) {
		return Reference.create(this, envObject, handle_id, initialRefcount, ownership);
	}
	createReferenceWithData(envObject, handle_id, initialRefcount, ownership, data) {
		return ReferenceWithData.create(this, envObject, handle_id, initialRefcount, ownership, data);
	}
	createReferenceWithFinalizer(envObject, handle_id, initialRefcount, ownership, finalize_callback = 0, finalize_data = 0, finalize_hint = 0) {
		return ReferenceWithFinalizer.create(this, envObject, handle_id, initialRefcount, ownership, finalize_callback, finalize_data, finalize_hint);
	}
	createResolver() {
		return this.isolate.createResolver();
	}
	adjustAmountOfExternalAllocatedMemory(changeInBytes) {
		return this.isolate.adjustAmountOfExternalAllocatedMemory(changeInBytes);
	}
	createEnv(filename, moduleApiVersion, bridge, nodeBinding) {
		moduleApiVersion = typeof moduleApiVersion !== "number" ? 8 : moduleApiVersion;
		if (moduleApiVersion < 8) moduleApiVersion = 8;
		else if (moduleApiVersion > 10 && moduleApiVersion !== 0x7fffffff) {
			const errorMessage = `${filename} requires Node-API version ${moduleApiVersion}, but this version of Node.js only supports version 10 add-ons.`;
			throw new Error(errorMessage);
		}
		const env = new NodeEnv(this, this.envStore, { ...bridge });
		env.filename = filename;
		env.moduleApiVersion = moduleApiVersion;
		env.nodeBinding = nodeBinding;
		this.addCleanupHook(env, () => {
			env.unref();
		}, 0);
		return env;
	}
	createFunction(envObject, napiCallback, data, name, dynamicExecution) {
		if (envObject.ctx !== this) throw new Error(`The napi_env (${envObject.address}) is not created by this context`);
		const callback = (envObject) => {
			return napiCallback(envObject.address, envObject.ctx.getCurrentScope().id);
		};
		let _;
		const staticFunctionWrapper = (withScope, envObject, data, callbackWrapper, callback) => {
			return function() {
				return withScope(envObject, this, arguments, data, _, callbackWrapper, callback);
			};
		};
		let functionWrapper;
		if (name && dynamicExecution && this.features.makeDynamicFunction) try {
			functionWrapper = this.features.makeDynamicFunction("withScope", "envObject", "data", "callbackWrapper", "callback", "return function " + name + "(){return withScope(envObject,this,arguments,data," + name + ",callbackWrapper,callback)};");
		} catch (_) {
			functionWrapper = staticFunctionWrapper;
		}
		else functionWrapper = staticFunctionWrapper;
		_ = functionWrapper(withScope, envObject, data, callbackWrapper, callback);
		if (functionWrapper === staticFunctionWrapper && this.features.setFunctionName && name) this.features.setFunctionName(_, name);
		return _;
	}
	createTrackedFinalizer(envObject, finalize_callback, finalize_data, finalize_hint) {
		return TrackedFinalizer.create(envObject, finalize_callback, finalize_data, finalize_hint);
	}
	getCurrentScope() {
		return this.isolate.getCurrentScope();
	}
	openScope(envObject) {
		const scope = this.isolate.openScope();
		envObject.openHandleScopes++;
		return scope;
	}
	closeScope(envObject, scope) {
		this.isolate.closeScope(scope);
		envObject.openHandleScopes--;
	}
	getEnv(env) {
		return this.envStore.deref(env);
	}
	getRef(ref) {
		return this.refStore.get(Number(ref));
	}
	getHandleScope(scope) {
		return this.isolate.getHandleScope(scope);
	}
	getCallbackInfo(info) {
		return this.isolate.getCallbackInfo(info);
	}
	napiValueFromJsValue(value) {
		return this.isolate.napiValueFromJsValue(value);
	}
	jsValueFromNapiValue(napiValue) {
		return this.isolate.jsValueFromNapiValue(napiValue);
	}
	createExternal(data) {
		return this.isolate.createExternal(data);
	}
	getExternalValue(external) {
		return this.isolate.getExternalValue(external);
	}
	isExternal(value) {
		return this.isolate.isExternal(value);
	}
	addCleanupHook(envObject, fn, arg) {
		if (this._isAborted) return;
		this.cleanupQueue.add(envObject, fn, arg);
	}
	removeCleanupHook(envObject, fn, arg) {
		this.cleanupQueue.remove(envObject, fn, arg);
	}
	runCleanup() {
		if (this._isAborted) return;
		while (!this._isAborted && !this.cleanupQueue.empty()) this.cleanupQueue.drain();
	}
	increaseWaitingRequestCounter() {
		if (this._isAborted) return;
		this.refCounter?.increase();
	}
	decreaseWaitingRequestCounter() {
		if (this._isAborted) return;
		this.refCounter?.decrease();
	}
	setCanCallIntoJs(value) {
		this._canCallIntoJs = value;
	}
	setStopping(value) {
		this._isStopping = value;
	}
	canCallIntoJs() {
		return this._canCallIntoJs && !this._isStopping && !this._isAborted;
	}
	isAborted() {
		return this._isAborted;
	}
	registerPendingTask(task) {
		if (this._isAborted) return () => {};
		this._pendingTasks.add(task);
		return () => {
			this._pendingTasks.delete(task);
		};
	}
	scheduleImmediate(callback) {
		if (this._isAborted) return;
		let done = false;
		const run = () => {
			if (done) return;
			done = true;
			cancel();
			if (this._isAborted) return;
			this._activeTaskDepth++;
			try {
				callback();
			} finally {
				this._activeTaskDepth--;
			}
		};
		const cancel = this.registerPendingTask(run);
		try {
			this.features.setImmediate(run);
		} catch (err) {
			done = true;
			cancel();
			throw err;
		}
	}
	scheduleMicrotask(callback) {
		if (this._isAborted) return;
		let done = false;
		const run = () => {
			if (done) return;
			done = true;
			cancel();
			if (this._isAborted) return;
			this._activeTaskDepth++;
			try {
				callback();
			} finally {
				this._activeTaskDepth--;
			}
		};
		const cancel = this.registerPendingTask(run);
		Promise.resolve().then(run);
	}
	hasPendingWork() {
		return !this._isAborted && this._pendingTasks.size > 0;
	}
	flush() {
		if (this._activeTaskDepth > 0) return;
		this._activeTaskDepth++;
		try {
			while (!this._isAborted && this._pendingTasks.size > 0) {
				const task = this._pendingTasks.values().next().value;
				this._pendingTasks.delete(task);
				task();
			}
		} finally {
			this._activeTaskDepth--;
		}
	}
	async drain() {
		while (!this._isAborted) {
			this.flush();
			if (this._isAborted) return;
			await Promise.resolve();
			if (this._isAborted || this._pendingTasks.size === 0) return;
		}
	}
	abort() {
		if (this._isAborted) return;
		this._isAborted = true;
		this._isStopping = true;
		this._canCallIntoJs = false;
		this._suppressDestroy = true;
		this._removeBeforeExitListener();
		this.refCounter?.abort();
		this.cleanupQueue.dispose();
		this._pendingTasks.clear();
	}
	getDylinkMetadata(binary) {
		return getDylinkMetadata(binary);
	}
	destroy() {
		if (this._isAborted) return;
		this.setStopping(true);
		this.setCanCallIntoJs(false);
		this.runCleanup();
		this._removeBeforeExitListener();
	}
};
let defaultContext;
function createContext$1(options) {
	return new Context(options);
}
function getDefaultContext$1() {
	if (!defaultContext) defaultContext = createContext$1();
	return defaultContext;
}
// ../../../node_modules/.store/@napi-rs-wasm-runtime-virtual-901e1da597/package/dist/emnapi-plugins.js
function asyncWork(emnapiPluginCtx) {
	const { emnapiCtx, emnapiNodeBinding, emnapiAsyncWorkPoolSize, GET_HEAP_DATA_VIEW } = emnapiPluginCtx;
	var mod = (function(exports, emnapi_shared, emscripten_runtime) {
		/**
		* @__deps $emnapiCtx
		* @__deps $emnapiEnv
		* @__deps $emnapiNodeBinding
		* @__deps $emnapiAsyncWorkPoolSize
		* @__postset
		* ```
		* emnapiAWST.init();
		* ```
		*/
		var emnapiAWST = {
			idGen: {},
			values: [void 0],
			queued: /* @__PURE__ */ new Set(),
			pending: [],
			pendingHead: 0,
			init: function() {
				const idGen = {
					nextId: 1,
					list: [],
					listHead: 0,
					generate: function() {
						let id;
						if (idGen.listHead < idGen.list.length) {
							id = idGen.list[idGen.listHead++];
							if (idGen.listHead === idGen.list.length) {
								idGen.list.length = 0;
								idGen.listHead = 0;
							}
						} else {
							id = idGen.nextId;
							idGen.nextId++;
						}
						return id;
					},
					reuse: function(id) {
						if (idGen.listHead >= 1024 && idGen.listHead * 2 >= idGen.list.length) {
							idGen.list.splice(0, idGen.listHead);
							idGen.listHead = 0;
						}
						idGen.list.push(id);
					}
				};
				emnapiAWST.idGen = idGen;
				emnapiAWST.values = [void 0];
				emnapiAWST.queued = /* @__PURE__ */ new Set();
				emnapiAWST.pending = [];
				emnapiAWST.pendingHead = 0;
			},
			create: function(env, resource, resourceName, execute, complete, data) {
				let asyncId = 0;
				let triggerAsyncId = 0;
				if (emnapiNodeBinding) {
					const asyncContext = emnapiNodeBinding.node.emitAsyncInit(resource, resourceName, -1);
					asyncId = asyncContext.asyncId;
					triggerAsyncId = asyncContext.triggerAsyncId;
				}
				const id = emnapiAWST.idGen.generate();
				emnapiAWST.values[id] = {
					env,
					id,
					resource,
					asyncId,
					triggerAsyncId,
					status: 0,
					execute,
					complete,
					data
				};
				return id;
			},
			callComplete: function(work, status) {
				if (emnapiCtx?.isAborted?.()) return;
				const complete = work.complete;
				const env = work.env;
				const data = work.data;
				const callback = () => {
					if (!complete) return;
					const envObject = emnapi_shared.emnapiEnv;
					const scope = emnapiCtx.openScope(envObject);
					try {
						envObject.callbackIntoModule(true, () => {
							emnapiPluginCtx.wasmTable.get(complete)(env, status, data);
						});
					} finally {
						emnapiCtx.closeScope(envObject, scope);
					}
				};
				if (emnapiNodeBinding) emnapiNodeBinding.node.makeCallback(work.resource, callback, [], {
					asyncId: work.asyncId,
					triggerAsyncId: work.triggerAsyncId
				});
				else callback();
			},
			queue: function(id) {
				const work = emnapiAWST.values[id];
				if (!work) return;
				if (work.status === 0) {
					work.status = 1;
					if (emnapiAWST.queued.size >= (Math.abs(emnapiAsyncWorkPoolSize) || 4)) {
						if (emnapiAWST.pendingHead >= 1024 && emnapiAWST.pendingHead * 2 >= emnapiAWST.pending.length) {
							emnapiAWST.pending.splice(0, emnapiAWST.pendingHead);
							emnapiAWST.pendingHead = 0;
						}
						emnapiAWST.pending.push(id);
						return;
					}
					emnapiAWST.queued.add(id);
					const env = work.env;
					const data = work.data;
					const execute = work.execute;
					work.status = 2;
					emnapiCtx.features.setImmediate(() => {
						if (emnapiCtx?.isAborted?.()) return;
						emnapiPluginCtx.wasmTable.get(execute)(env, data);
						emnapiAWST.queued.delete(id);
						work.status = 3;
						if (emnapiCtx?.isAborted?.()) return;
						emnapiCtx.features.setImmediate(() => {
							if (emnapiCtx?.isAborted?.()) return;
							emnapiAWST.callComplete(work, 0);
						});
						if (emnapiAWST.pendingHead < emnapiAWST.pending.length) {
							const nextWorkId = emnapiAWST.pending[emnapiAWST.pendingHead++];
							if (emnapiAWST.pendingHead === emnapiAWST.pending.length) {
								emnapiAWST.pending.length = 0;
								emnapiAWST.pendingHead = 0;
							}
							emnapiAWST.values[nextWorkId].status = 0;
							emnapiAWST.queue(nextWorkId);
						}
					});
				}
			},
			cancel: function(id) {
				const index = emnapiAWST.pending.indexOf(id, emnapiAWST.pendingHead);
				if (index !== -1) {
					const work = emnapiAWST.values[id];
					if (work && work.status === 1) {
						work.status = 4;
						emnapiAWST.pending.splice(index, 1);
						if (emnapiAWST.pendingHead === emnapiAWST.pending.length) {
							emnapiAWST.pending.length = 0;
							emnapiAWST.pendingHead = 0;
						}
						emnapiCtx.features.setImmediate(() => {
							if (emnapiCtx?.isAborted?.()) return;
							emnapiAWST.callComplete(work, 11);
						});
						return 0;
					} else return 9;
				}
				return 9;
			},
			remove: function(id) {
				const work = emnapiAWST.values[id];
				if (!work) return;
				if (emnapiNodeBinding) emnapiNodeBinding.node.emitAsyncDestroy({
					asyncId: work.asyncId,
					triggerAsyncId: work.triggerAsyncId
				});
				emnapiAWST.values[id] = void 0;
				emnapiAWST.idGen.reuse(id);
			}
		};
		const { _emnapi_node_emit_async_init, _emnapi_node_emit_async_destroy, _emnapi_runtime_keepalive_pop, _emnapi_runtime_keepalive_push } = emnapiPluginCtx;
		var emnapiAWMT = {
			pool: [],
			workerReady: null,
			globalAddress: 0,
			globalOffset: {
				idle_threads: 0,
				q: 4,
				next: 4,
				prev: 8,
				mutex: 12,
				cond: 16,
				exit_message: 20,
				end: 28
			},
			offset: {
				resource: 0,
				async_id: 8,
				trigger_async_id: 16,
				env: 24,
				status: 28,
				queue: 32,
				queue_next: 32,
				queue_prev: 36,
				data: 40,
				execute: 44,
				complete: 48,
				end: 52
			},
			/**
			* When another thread grows the shared WebAssembly.Memory, this agent's
			* cached `wasmMemory.buffer` may still have the old shorter length
			* (V8 refreshes it lazily). If a pointer derived from shared memory lies
			* beyond the cached length, `wasmMemory.grow(0)` forces the agent to
			* observe the current memory size and refreshes the buffer.
			*/
			ensureBufferFor(end) {
				let buffer = emscripten_runtime.wasmMemory.buffer;
				if (end > buffer.byteLength) {
					emscripten_runtime.wasmMemory.grow(0);
					buffer = emscripten_runtime.wasmMemory.buffer;
				}
				return buffer;
			},
			init() {
				emnapiAWMT.pool = [];
				emnapiAWMT.workerReady = null;
				if (typeof emscripten_runtime.PThread !== "undefined") {
					emscripten_runtime.PThread.unusedWorkers.forEach(emnapiAWMT.addListener);
					Object.values(emscripten_runtime.PThread.pthreads).forEach(emnapiAWMT.addListener);
					const __original_getNewWorker = emscripten_runtime.PThread.getNewWorker;
					emscripten_runtime.PThread.getNewWorker = function() {
						const r = __original_getNewWorker.apply(this, arguments);
						emnapiAWMT.addListener(r);
						return r;
					};
				}
			},
			addListener(worker) {
				if (!worker) return false;
				if (worker._emnapiAWMTListener) return true;
				const handler = function(e) {
					const __emnapi__ = (emscripten_runtime.ENVIRONMENT_IS_NODE ? e : e.data).__emnapi__;
					if (__emnapi__) {
						const type = __emnapi__.type;
						const payload = __emnapi__.payload;
						if (type === "async-work-complete") {
							if (emnapiCtx?.isAborted?.()) return;
							emnapiAWMT.callComplete(payload.work, 0);
						}
					}
				};
				const dispose = function() {
					if (emscripten_runtime.ENVIRONMENT_IS_NODE) worker.off("message", handler);
					else worker.removeEventListener("message", handler, false);
					delete worker._emnapiAWMTListener;
				};
				worker._emnapiAWMTListener = {
					handler,
					dispose
				};
				if (emscripten_runtime.ENVIRONMENT_IS_NODE) worker.on("message", handler);
				else worker.addEventListener("message", handler, false);
				return true;
			},
			initGlobal() {
				if (!emnapiAWMT.globalAddress) {
					emnapiAWMT.globalAddress = emscripten_runtime._malloc(emnapiAWMT.globalOffset.end);
					emnapiAWMT.globalAddress >>>= 0;
					const size = emnapiAWMT.globalOffset.end;
					const addr = emnapiAWMT.globalAddress;
					new Uint8Array(emnapiAWMT.ensureBufferFor(addr + size), addr, size).fill(0);
					emnapiAWMT.queueInit(emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.q);
					emnapiAWMT.queueInit(emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.exit_message);
				}
			},
			terminateWorkers() {
				emnapiAWMT.pool.forEach((w) => {
					w._emnapiAWMTListener?.dispose();
					w._emnapiTSFNListener?.dispose();
					w.terminate();
				});
				emnapiAWMT.pool.length = 0;
			},
			initWorkers(n) {
				if (emscripten_runtime.ENVIRONMENT_IS_PTHREAD) return emnapiAWMT.workerReady || (emnapiAWMT.workerReady = Promise.resolve());
				if (emnapiAWMT.workerReady) return emnapiAWMT.workerReady;
				if (!("emnapi_async_worker_create" in emscripten_runtime.wasmInstance.exports)) throw new TypeError("`emnapi_async_worker_create` is not exported, please try to add `--export=emnapi_async_worker_create` to linker flags");
				const emnapi_async_worker_create = emscripten_runtime.wasmInstance.exports.emnapi_async_worker_create;
				const args = [];
				emnapiAWMT.initGlobal();
				for (let i = 0; i < n; ++i) args.push(emnapi_async_worker_create(1, emnapiAWMT.globalAddress));
				const promises = args.map((index) => {
					if (index === 0) return Promise.reject(/* @__PURE__ */ new Error("Failed to create async worker"));
					let worker;
					if (index < 0) {
						worker = emnapiAWMT.pool[-index - 1];
						if (worker) return worker.whenLoaded;
					}
					index >>>= 0;
					const tidOffset = 20;
					const tid = new DataView(emnapiAWMT.ensureBufferFor(index + tidOffset + 4)).getInt32(index + tidOffset, true);
					worker = emscripten_runtime.PThread.pthreads[tid];
					return worker.whenLoaded;
				});
				emnapiAWMT.workerReady = Promise.all(promises);
				return emnapiAWMT.workerReady;
			},
			getResource(work) {
				emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.resource + 4);
				return GET_HEAP_DATA_VIEW().getUint32(work + emnapiAWMT.offset.resource, true);
			},
			getExecute(work) {
				emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.execute + 4);
				return GET_HEAP_DATA_VIEW().getUint32(work + emnapiAWMT.offset.execute, true);
			},
			getComplete(work) {
				emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.complete + 4);
				return GET_HEAP_DATA_VIEW().getUint32(work + emnapiAWMT.offset.complete, true);
			},
			getEnv(work) {
				emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.env + 4);
				return GET_HEAP_DATA_VIEW().getUint32(work + emnapiAWMT.offset.env, true);
			},
			getData(work) {
				emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.data + 4);
				return GET_HEAP_DATA_VIEW().getUint32(work + emnapiAWMT.offset.data, true);
			},
			getMutex() {
				const index = emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.mutex;
				const mutex = {
					lock() {
						const isBrowserMain = typeof window !== "undefined" && typeof document !== "undefined" && !emscripten_runtime.ENVIRONMENT_IS_NODE;
						const i32a = new Int32Array(emnapiAWMT.ensureBufferFor(index + 4), index, 1);
						if (isBrowserMain) {
							while (true) if (Atomics.compareExchange(i32a, 0, 0, 10) === 0) return;
						} else while (true) {
							if (Atomics.compareExchange(i32a, 0, 0, 10) === 0) return;
							Atomics.wait(i32a, 0, 10);
						}
					},
					unlock() {
						const i32a = new Int32Array(emnapiAWMT.ensureBufferFor(index + 4), index, 1);
						if (Atomics.compareExchange(i32a, 0, 10, 0) !== 10) throw new Error("Tried to unlock while not holding the mutex");
						Atomics.notify(i32a, 0, 1);
					},
					execute(fn) {
						mutex.lock();
						try {
							return fn();
						} finally {
							mutex.unlock();
						}
					}
				};
				return mutex;
			},
			getCond() {
				const index = emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.cond;
				const mutex = emnapiAWMT.getMutex();
				return {
					wait() {
						const i32a = new Int32Array(emnapiAWMT.ensureBufferFor(index + 4), index, 1);
						const value = Atomics.load(i32a, 0);
						mutex.unlock();
						Atomics.wait(i32a, 0, value);
						mutex.lock();
					},
					signal() {
						const i32a = new Int32Array(emnapiAWMT.ensureBufferFor(index + 4), index, 1);
						Atomics.add(i32a, 0, 1);
						Atomics.notify(i32a, 0, 1);
					}
				};
			},
			queueInit(q) {
				emnapiAWMT.ensureBufferFor(q + 4 + 4);
				GET_HEAP_DATA_VIEW().setUint32(q, q, true);
				GET_HEAP_DATA_VIEW().setUint32(q + 4, q, true);
			},
			queueInsertTail(h, q) {
				emnapiAWMT.ensureBufferFor(h + 4 + 4);
				emnapiAWMT.ensureBufferFor(q + 4 + 4);
				GET_HEAP_DATA_VIEW().setUint32(q, h, true);
				const tempValue = GET_HEAP_DATA_VIEW().getUint32(h + 4, true);
				GET_HEAP_DATA_VIEW().setUint32(q + 4, tempValue, true);
				const qprev = GET_HEAP_DATA_VIEW().getUint32(q + 4, true);
				GET_HEAP_DATA_VIEW().setUint32(qprev, q, true);
				GET_HEAP_DATA_VIEW().setUint32(h + 4, q, true);
			},
			queueRemove(q) {
				emnapiAWMT.ensureBufferFor(q + 4 + 4);
				const qprev = GET_HEAP_DATA_VIEW().getUint32(q + 4, true);
				const qnext = GET_HEAP_DATA_VIEW().getUint32(q, true);
				GET_HEAP_DATA_VIEW().setUint32(qprev, qnext, true);
				GET_HEAP_DATA_VIEW().setUint32(qnext + 4, qprev, true);
			},
			queueEmpty(q) {
				emnapiAWMT.ensureBufferFor(q + 4);
				return q == GET_HEAP_DATA_VIEW().getUint32(q, true);
			},
			scheduleWork: function(work) {
				if (!emnapiAWMT.workerReady?.ready) emnapiAWMT.initWorkers(emnapi_shared._emnapi_async_work_pool_size()).then(() => {
					emnapiAWMT.workerReady.ready = true;
				}).catch((err) => {
					emnapiAWMT.workerReady = null;
					throw err;
				});
				_emnapi_runtime_keepalive_push();
				emnapiCtx.increaseWaitingRequestCounter();
				const statusBuffer = new Int32Array(emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.status + 4), work + emnapiAWMT.offset.status, 1);
				Atomics.store(statusBuffer, 0, 0);
				const mutex = emnapiAWMT.getMutex();
				const cond = emnapiAWMT.getCond();
				mutex.lock();
				try {
					emnapiAWMT.queueInsertTail(emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.q, work + emnapiAWMT.offset.queue);
				} catch (err) {
					_emnapi_runtime_keepalive_pop();
					emnapiCtx.decreaseWaitingRequestCounter();
					mutex.unlock();
					throw err;
				}
				emnapiAWMT.ensureBufferFor(emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.idle_threads + 4);
				if (GET_HEAP_DATA_VIEW().getUint32(emnapiAWMT.globalAddress + emnapiAWMT.globalOffset.idle_threads, true) > 0) cond.signal();
				mutex.unlock();
			},
			cancelWork(work) {
				let cancelled = false;
				emnapiAWMT.getMutex().execute(() => {
					emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.status + 4);
					cancelled = !emnapiAWMT.queueEmpty(work + emnapiAWMT.offset.queue) && GET_HEAP_DATA_VIEW().getInt32(work + emnapiAWMT.offset.status, true) !== 2;
					if (cancelled) emnapiAWMT.queueRemove(work + emnapiAWMT.offset.queue);
				});
				if (!cancelled) return 9;
				if (Atomics.compareExchange(new Int32Array(emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.status + 4), work + emnapiAWMT.offset.status, 1), 0, 0, 1) !== 0) return 9;
				const runComplete = () => {
					if (emnapiCtx?.isAborted?.()) return;
					emnapiAWMT.callComplete(work, 11);
				};
				if (typeof emnapiCtx.scheduleImmediate === "function") emnapiCtx.scheduleImmediate(runComplete);
				else emnapiCtx.features.setImmediate(runComplete);
				return 0;
			},
			callComplete: function(work, status) {
				if (emnapiCtx?.isAborted?.()) return;
				_emnapi_runtime_keepalive_pop();
				emnapiCtx.decreaseWaitingRequestCounter();
				const complete = emnapiAWMT.getComplete(work);
				const env = emnapiAWMT.getEnv(work);
				const data = emnapiAWMT.getData(work);
				const envObject = emnapi_shared.emnapiEnv;
				const scope = emnapiCtx.openScope(envObject);
				const callback = () => {
					if (!complete) return;
					envObject.callbackIntoModule(true, () => {
						emnapiPluginCtx.wasmTable.get(complete)(env, status, data);
					});
				};
				try {
					if (emnapiNodeBinding) {
						const resource = emnapiAWMT.getResource(work);
						const resource_value = emnapiCtx.getRef(resource).get();
						const resourceObject = emnapiCtx.jsValueFromNapiValue(resource_value);
						const view = new DataView(emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.trigger_async_id + 8));
						const asyncId = view.getFloat64(work + emnapiAWMT.offset.async_id, true);
						const triggerAsyncId = view.getFloat64(work + emnapiAWMT.offset.trigger_async_id, true);
						emnapiNodeBinding.node.makeCallback(resourceObject, callback, [], {
							asyncId,
							triggerAsyncId
						});
					} else callback();
				} finally {
					emnapiCtx.closeScope(envObject, scope);
				}
			}
		};
		emnapiAWST.init();
		emnapiAWMT.init();
		/** @__sig ippppppp */
		var napi_create_async_work = emnapi_shared.singleThreadAsyncWork ? function(env, resource, resource_name, execute, complete, data, result) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			envObject.checkGCAccess();
			if (!execute) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			let resourceObject;
			if (resource) resourceObject = Object(emnapiCtx.jsValueFromNapiValue(resource));
			else resourceObject = {};
			if (!resource_name) return envObject.setLastError(1);
			const resourceName = String(emnapiCtx.jsValueFromNapiValue(resource_name));
			const id = emnapiAWST.create(env, resourceObject, resourceName, execute, complete, data);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, id, true);
			return envObject.clearLastError();
		} : function(env, resource, resource_name, execute, complete, data, result) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			envObject.checkGCAccess();
			if (!execute) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			let resourceObject;
			if (resource) resourceObject = Object(emnapiCtx.jsValueFromNapiValue(resource));
			else resourceObject = {};
			if (!resource_name) return envObject.setLastError(1);
			const sizeofAW = emnapiAWMT.offset.end;
			let aw = emscripten_runtime._malloc(sizeofAW);
			if (!aw) return envObject.setLastError(9);
			aw >>>= 0;
			new Uint8Array(emnapiAWMT.ensureBufferFor(aw + sizeofAW)).subarray(aw, aw + sizeofAW).fill(0);
			const s = emnapiCtx.napiValueFromJsValue(resourceObject);
			const resource_ = emnapiCtx.createReference(envObject, s, 1, 1).id;
			GET_HEAP_DATA_VIEW().setUint32(aw, resource_, true);
			_emnapi_node_emit_async_init(s, resource_name, -1, aw + emnapiAWMT.offset.async_id);
			GET_HEAP_DATA_VIEW().setUint32(aw + emnapiAWMT.offset.env, env, true);
			GET_HEAP_DATA_VIEW().setUint32(aw + emnapiAWMT.offset.execute, execute, true);
			GET_HEAP_DATA_VIEW().setUint32(aw + emnapiAWMT.offset.complete, complete, true);
			GET_HEAP_DATA_VIEW().setUint32(aw + emnapiAWMT.offset.data, data, true);
			emnapiAWMT.queueInit(aw + emnapiAWMT.offset.queue);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, aw, true);
			return envObject.clearLastError();
		};
		/** @__sig ipp */
		var napi_delete_async_work = emnapi_shared.singleThreadAsyncWork ? function(env, work) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			envObject.checkGCAccess();
			if (!work) return envObject.setLastError(1);
			work >>>= 0;
			emnapiAWST.remove(work);
			return envObject.clearLastError();
		} : function(env, work) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			envObject.checkGCAccess();
			if (!work) return envObject.setLastError(1);
			work >>>= 0;
			const resource = emnapiAWMT.getResource(work);
			emnapiCtx.getRef(resource).dispose();
			if (emnapiNodeBinding) {
				const view = new DataView(emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.trigger_async_id + 8));
				const asyncId = view.getFloat64(work + emnapiAWMT.offset.async_id, true);
				const triggerAsyncId = view.getFloat64(work + emnapiAWMT.offset.trigger_async_id, true);
				_emnapi_node_emit_async_destroy(asyncId, triggerAsyncId);
			}
			emscripten_runtime._free(work);
			return envObject.clearLastError();
		};
		/** @__sig ipp */
		var napi_queue_async_work = emnapi_shared.singleThreadAsyncWork ? function(env, work) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			if (!work) return envObject.setLastError(1);
			work >>>= 0;
			emnapiAWST.queue(work);
			return envObject.clearLastError();
		} : function(env, work) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			if (!work) return envObject.setLastError(1);
			work >>>= 0;
			emnapiAWMT.scheduleWork(work);
			return envObject.clearLastError();
		};
		/** @__sig ipp */
		var napi_cancel_async_work = emnapi_shared.singleThreadAsyncWork ? function(env, work) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			if (!work) return envObject.setLastError(1);
			work >>>= 0;
			const status = emnapiAWST.cancel(work);
			if (status === 0) return envObject.clearLastError();
			return envObject.setLastError(status);
		} : function(env, work) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			if (!work) return envObject.setLastError(1);
			work >>>= 0;
			const status = emnapiAWMT.cancelWork(work);
			if (status === 0) return envObject.clearLastError();
			return envObject.setLastError(status);
		};
		/** @__sig pp */
		function _emnapi_async_worker(globalAddress) {
			globalAddress >>>= 0;
			emnapiAWMT.globalAddress = globalAddress;
			const mutex = emnapiAWMT.getMutex();
			const cond = emnapiAWMT.getCond();
			mutex.lock();
			const exitMessageAddr = globalAddress + emnapiAWMT.globalOffset.exit_message;
			const idleThreadsAddr = globalAddress + emnapiAWMT.globalOffset.idle_threads;
			const workerQueueAddr = globalAddress + emnapiAWMT.globalOffset.q;
			for (;;) {
				emnapiAWMT.ensureBufferFor(workerQueueAddr + 4);
				while (emnapiAWMT.queueEmpty(workerQueueAddr)) {
					Atomics.add(new Int32Array(emnapiAWMT.ensureBufferFor(idleThreadsAddr + 4), idleThreadsAddr, 1), 0, 1);
					cond.wait();
					Atomics.sub(new Int32Array(emnapiAWMT.ensureBufferFor(idleThreadsAddr + 4), idleThreadsAddr, 1), 0, 1);
				}
				const q = GET_HEAP_DATA_VIEW().getUint32(workerQueueAddr, true);
				if (q === exitMessageAddr) {
					cond.signal();
					mutex.unlock();
					break;
				}
				const work = q - emnapiAWMT.offset.queue;
				emnapiAWMT.queueRemove(q);
				emnapiAWMT.queueInit(q);
				mutex.unlock();
				const statusBuffer = new Int32Array(emnapiAWMT.ensureBufferFor(work + emnapiAWMT.offset.status + 4), work + emnapiAWMT.offset.status, 1);
				if (Atomics.load(statusBuffer, 0) === 1) emscripten_runtime.abort("unreachable");
				const execute = emnapiAWMT.getExecute(work);
				const env = emnapiAWMT.getEnv(work);
				const data = emnapiAWMT.getData(work);
				emnapiPluginCtx.wasmTable.get(execute)(env, data);
				Atomics.store(statusBuffer, 0, 2);
				(0, emnapi_shared.addonModule.postMessage)({ __emnapi__: {
					type: "async-work-complete",
					payload: { work }
				} });
				mutex.lock();
			}
			return 0;
		}
		/** @__sig ipp */
		function _emnapi_spawn_worker(f, globalAddress) {
			if (typeof emnapi_shared.onCreateWorker !== "function") throw new TypeError("`options.onCreateWorker` is not a function");
			const promises = [];
			const args = [];
			if (!("emnapi_async_worker_create" in emscripten_runtime.wasmInstance.exports)) throw new TypeError("`emnapi_async_worker_create` is not exported, please try to add `--export=emnapi_async_worker_create` to linker flags");
			args.push(emscripten_runtime.wasmInstance.exports.emnapi_async_worker_create(0, 0));
			let ret;
			try {
				const worker = emnapi_shared.onCreateWorker({
					type: "async-work",
					name: "emnapi-async-worker"
				});
				const handleError = () => {
					if (!worker.loaded) return;
					Promise.resolve().then(() => {
						emnapiAWMT.terminateWorkers();
						emscripten_runtime.PThread.terminateAllThreads();
					});
				};
				if (emscripten_runtime.ENVIRONMENT_IS_NODE) worker.on("error", handleError);
				else worker.addEventListener("error", handleError, false);
				const p = emscripten_runtime.PThread.loadWasmModuleToWorker(worker);
				emnapiAWMT.addListener(worker);
				if (typeof emnapiPluginCtx.emnapiTSFN !== "undefined") emnapiPluginCtx.emnapiTSFN.addListener(worker);
				promises.push(p.then(() => {
					if (typeof worker.unref === "function") worker.unref();
				}));
				ret = emnapiAWMT.pool.push(worker) - 1;
				const arg = args[0];
				worker.threadBlockBase = arg;
				worker.postMessage({ __emnapi__: {
					type: "async-worker-init",
					payload: {
						arg,
						func: [f, globalAddress]
					}
				} });
			} catch (err) {
				const arg = args[0];
				emscripten_runtime._free(arg);
				throw err;
			}
			return ret;
		}
		function initWorker(startArg, func) {
			if (emnapi_shared.addonModule.childThread) {
				if (typeof emscripten_runtime.wasmInstance.exports.emnapi_async_worker_init !== "function") throw new TypeError("`emnapi_async_worker_init` is not exported, please try to add `--export=emnapi_async_worker_init` to linker flags");
				emscripten_runtime.wasmInstance.exports.emnapi_async_worker_init(startArg);
				emnapiPluginCtx.wasmTable.get(func[0])(func[1]);
			} else throw new Error("startThread is only available in child threads");
		}
		emnapi_shared.addonModule.initWorker = initWorker;
		exports._emnapi_async_worker = _emnapi_async_worker;
		exports._emnapi_spawn_worker = _emnapi_spawn_worker;
		exports.napi_cancel_async_work = napi_cancel_async_work;
		exports.napi_create_async_work = napi_create_async_work;
		exports.napi_delete_async_work = napi_delete_async_work;
		exports.napi_queue_async_work = napi_queue_async_work;
		return exports;
	})({}, emnapiPluginCtx, emnapiPluginCtx);
	return { importObject: (original) => {
		Object.keys(mod).forEach((key) => {
			if (key.startsWith("napi_") || key.startsWith("node_api_")) original.napi[key] = mod[key];
			else original.env[key] = mod[key];
		});
	} };
}
function threadsafeFunction(emnapiPluginCtx) {
	const { emnapiCtx, emnapiNodeBinding, GET_HEAP_DATA_VIEW, _emnapi_node_emit_async_destroy: __emnapi_node_emit_async_destroy, _emnapi_node_emit_async_init: __emnapi_node_emit_async_init, _emnapi_runtime_keepalive_pop: __emnapi_runtime_keepalive_pop, _emnapi_runtime_keepalive_push: __emnapi_runtime_keepalive_push } = emnapiPluginCtx;
	var mod = (function(exports, emnapi_shared, emscripten_runtime) {
		/**
		* @__deps malloc
		* @__deps free
		* @__deps $emnapiCtx
		* @__deps $emnapiEnv
		* @__deps $emnapiNodeBinding
		* @__deps _emnapi_node_emit_async_destroy
		* @__deps _emnapi_runtime_keepalive_pop
		* @__postset
		* ```
		* emnapiTSFN.init();
		* ```
		*/
		const emnapiTSFN = {
			_liveSet: {},
			_pendingCancels: {},
			_dispatching: {},
			_deferredFinalize: {},
			offset: {
				__size__: 0,
				resource: 0,
				async_id: 0,
				trigger_async_id: 0,
				queue_size: 0,
				is_some: 0,
				queue: 0,
				async_pending: 0,
				async_u_fd: 0,
				thread_count: 0,
				state: 0,
				dispatch_state: 0,
				context: 0,
				max_queue_size: 0,
				ref: 0,
				env: 0,
				finalize_data: 0,
				finalize_cb: 0,
				call_js_cb: 0,
				handles_closing: 0,
				async_ref: 0,
				mutex: 0,
				cond: 0
			},
			init() {
				emnapiTSFN._liveSet = /* @__PURE__ */ new Set();
				emnapiTSFN._pendingCancels = /* @__PURE__ */ new Map();
				emnapiTSFN._dispatching = /* @__PURE__ */ new Set();
				emnapiTSFN._deferredFinalize = /* @__PURE__ */ new Set();
				emnapiTSFN.offset.__size__ = 184;
				emnapiTSFN.offset.resource = 0;
				emnapiTSFN.offset.async_id = 8;
				emnapiTSFN.offset.trigger_async_id = 16;
				emnapiTSFN.offset.queue_size = 60;
				emnapiTSFN.offset.is_some = 24;
				emnapiTSFN.offset.queue = 64;
				emnapiTSFN.offset.async_pending = 132;
				emnapiTSFN.offset.async_u_fd = 96;
				emnapiTSFN.offset.thread_count = 136;
				emnapiTSFN.offset.state = 140;
				emnapiTSFN.offset.dispatch_state = 144;
				emnapiTSFN.offset.context = 148;
				emnapiTSFN.offset.max_queue_size = 152;
				emnapiTSFN.offset.ref = 156;
				emnapiTSFN.offset.env = 160;
				emnapiTSFN.offset.finalize_data = 164;
				emnapiTSFN.offset.finalize_cb = 168;
				emnapiTSFN.offset.call_js_cb = 172;
				emnapiTSFN.offset.handles_closing = 176;
				emnapiTSFN.offset.async_ref = 180;
				emnapiTSFN.offset.mutex = 32;
				emnapiTSFN.offset.cond = 56;
				emnapiTSFN.offset.mutex = emnapiTSFN.offset.mutex + 4;
				if (typeof emscripten_runtime.PThread !== "undefined") {
					emscripten_runtime.PThread.unusedWorkers.forEach(emnapiTSFN.addListener);
					Object.values(emscripten_runtime.PThread.pthreads).forEach(emnapiTSFN.addListener);
					const __original_getNewWorker = emscripten_runtime.PThread.getNewWorker;
					emscripten_runtime.PThread.getNewWorker = function() {
						const r = __original_getNewWorker.apply(this, arguments);
						emnapiTSFN.addListener(r);
						return r;
					};
				}
			},
			addListener(worker) {
				if (!worker) return false;
				if (worker._emnapiTSFNListener) return true;
				const handler = function(e) {
					const __emnapi__ = (emscripten_runtime.ENVIRONMENT_IS_NODE ? e : e.data).__emnapi__;
					if (__emnapi__) {
						const type = __emnapi__.type;
						const payload = __emnapi__.payload;
						if (type === "tsfn-send") {
							if (emnapiCtx?.isAborted?.()) return;
							if (!emnapiTSFN._liveSet.has(payload.tsfn)) return;
							const pendng = payload.tsfn + emnapiTSFN.offset.async_pending;
							if (Atomics.load(emnapiTSFN.i32(pendng + 4), pendng >>> 2) !== 0) emnapiTSFN.enqueue(payload.tsfn);
						}
					}
				};
				const dispose = function() {
					if (emscripten_runtime.ENVIRONMENT_IS_NODE) worker.off("message", handler);
					else worker.removeEventListener("message", handler, false);
					delete worker._emnapiTSFNListener;
				};
				worker._emnapiTSFNListener = {
					handler,
					dispose
				};
				if (emscripten_runtime.ENVIRONMENT_IS_NODE) worker.on("message", handler);
				else worker.addEventListener("message", handler, false);
				return true;
			},
			/**
			* When another thread grows the shared WebAssembly.Memory, this agent's
			* cached `wasmMemory.buffer` may still have the old shorter length
			* (V8 refreshes it lazily). If a pointer derived from shared memory lies
			* beyond the cached length, `wasmMemory.grow(0)` forces the agent to
			* observe the current memory size and refreshes the buffer.
			*/
			ensureBufferFor(end) {
				let buffer = emscripten_runtime.wasmMemory.buffer;
				if (end > buffer.byteLength) {
					emscripten_runtime.wasmMemory.grow(0);
					buffer = emscripten_runtime.wasmMemory.buffer;
				}
				return buffer;
			},
			/**
			* Whole-memory views for the Atomics calls in this file, cached per buffer object. `ensureBufferFor` returns a
			* new buffer only after the memory grows, so a view is made once per growth instead of once per access.
			*/
			views: {
				buffer: void 0,
				i8: void 0,
				i32: void 0,
				u32: void 0,
				i64: void 0,
				u64: void 0
			},
			viewsFor(end) {
				const buffer = emnapiTSFN.ensureBufferFor(end);
				const views = emnapiTSFN.views;
				if (views.buffer !== buffer) {
					views.buffer = buffer;
					views.i8 = views.i32 = views.u32 = views.i64 = views.u64 = void 0;
				}
				return views;
			},
			i8(end) {
				const views = emnapiTSFN.viewsFor(end);
				return views.i8 || (views.i8 = new Int8Array(views.buffer));
			},
			i32(end) {
				const views = emnapiTSFN.viewsFor(end);
				return views.i32 || (views.i32 = new Int32Array(views.buffer));
			},
			u32(end) {
				const views = emnapiTSFN.viewsFor(end);
				return views.u32 || (views.u32 = new Uint32Array(views.buffer));
			},
			i64(end) {
				const views = emnapiTSFN.viewsFor(end);
				return views.i64 || (views.i64 = new BigInt64Array(views.buffer));
			},
			u64(end) {
				const views = emnapiTSFN.viewsFor(end);
				return views.u64 || (views.u64 = new BigUint64Array(views.buffer));
			},
			initQueue(func) {
				const size = 8;
				let queue = emscripten_runtime._malloc(size);
				if (!queue) return false;
				queue >>>= 0;
				new Uint8Array(emnapiTSFN.ensureBufferFor(queue + size), queue, size).fill(0);
				emnapiTSFN.storeSizeTypeValue(func + emnapiTSFN.offset.queue, queue, false);
				return true;
			},
			destroyQueue(func) {
				const queue = emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.queue, false);
				if (queue) {
					let node = emnapiTSFN.loadSizeTypeValue(queue, false);
					while (node !== 0) {
						const next = emnapiTSFN.loadSizeTypeValue(node + 4, false);
						emscripten_runtime._free(node);
						node = next;
					}
					emscripten_runtime._free(queue);
				}
			},
			pushQueue(func, data) {
				const queue = emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.queue, false);
				const head = emnapiTSFN.loadSizeTypeValue(queue, false);
				const tail = emnapiTSFN.loadSizeTypeValue(queue + 4, false);
				let node = emscripten_runtime._malloc(8);
				if (!node) throw new Error("OOM");
				node >>>= 0;
				emnapiTSFN.storeSizeTypeValue(node, data, false);
				emnapiTSFN.storeSizeTypeValue(node + 4, 0, false);
				if (head === 0 && tail === 0) {
					emnapiTSFN.storeSizeTypeValue(queue, node, false);
					emnapiTSFN.storeSizeTypeValue(queue + 4, node, false);
				} else {
					emnapiTSFN.storeSizeTypeValue(tail + 4, node, false);
					emnapiTSFN.storeSizeTypeValue(queue + 4, node, false);
				}
				emnapiTSFN.addQueueSize(func);
			},
			shiftQueue(func) {
				const queue = emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.queue, false);
				const head = emnapiTSFN.loadSizeTypeValue(queue, false);
				if (head === 0) return 0;
				const node = head;
				const next = emnapiTSFN.loadSizeTypeValue(head + 4, false);
				emnapiTSFN.storeSizeTypeValue(queue, next, false);
				if (next === 0) emnapiTSFN.storeSizeTypeValue(queue + 4, 0, false);
				emnapiTSFN.storeSizeTypeValue(node + 4, 0, false);
				const value = emnapiTSFN.loadSizeTypeValue(node, false);
				emscripten_runtime._free(node);
				emnapiTSFN.subQueueSize(func);
				return value;
			},
			push(func, data, mode) {
				const waitCondition = () => {
					const queueSize = emnapiTSFN.getQueueSize(func);
					const maxSize = emnapiTSFN.getMaxQueueSize(func);
					return queueSize >= maxSize && maxSize > 0 && emnapiTSFN.getState(func) === 0;
				};
				const isBrowserMain = typeof window !== "undefined" && typeof document !== "undefined" && !emscripten_runtime.ENVIRONMENT_IS_NODE;
				let shouldDelete = false;
				const ret = emnapiTSFN.mutexExecute(func, () => {
					while (waitCondition()) {
						if (mode === 0) return 15;
						/**
						* Browser JS main thread can not use `Atomics.wait`
						*
						* Related:
						* https://github.com/nodejs/node/pull/32689
						* https://github.com/nodejs/node/pull/33453
						*/
						if (isBrowserMain) return 21;
						emnapiTSFN.condWait(func);
					}
					if (emnapiTSFN.getState(func) === 0) {
						emnapiTSFN.pushQueue(func, data);
						emnapiTSFN.send(func);
						return 0;
					}
					if (emnapiTSFN.getThreadCount(func) === 0) return 1;
					emnapiTSFN.subThreadCount(func);
					if (!(emnapiTSFN.getState(func) === 2 && emnapiTSFN.getThreadCount(func) === 0)) return 16;
					shouldDelete = true;
					return 16;
				});
				if (shouldDelete) emnapiTSFN.destroy(func);
				return ret;
			},
			mutexLock(func) {
				const index = func + emnapiTSFN.offset.mutex;
				const isBrowserMain = typeof window !== "undefined" && typeof document !== "undefined" && !emscripten_runtime.ENVIRONMENT_IS_NODE;
				const i32a = emnapiTSFN.i32(index + 4);
				if (isBrowserMain) {
					while (true) if (Atomics.compareExchange(i32a, index >>> 2, 0, 10) === 0) return;
				} else while (true) {
					if (Atomics.compareExchange(i32a, index >>> 2, 0, 10) === 0) return;
					Atomics.wait(i32a, index >>> 2, 10);
				}
			},
			mutexUnlock(func) {
				const index = func + emnapiTSFN.offset.mutex;
				const i32a = emnapiTSFN.i32(index + 4);
				if (Atomics.compareExchange(i32a, index >>> 2, 10, 0) !== 10) throw new Error("Tried to unlock while not holding the mutex");
				Atomics.notify(i32a, index >>> 2, 1);
			},
			mutexExecute(func, fn) {
				emnapiTSFN.mutexLock(func);
				try {
					return fn();
				} finally {
					emnapiTSFN.mutexUnlock(func);
				}
			},
			condWait(func) {
				const index = func + emnapiTSFN.offset.cond;
				const i32a = emnapiTSFN.i32(index + 4);
				const value = Atomics.load(i32a, index >>> 2);
				emnapiTSFN.mutexUnlock(func);
				Atomics.wait(i32a, index >>> 2, value);
				emnapiTSFN.mutexLock(func);
			},
			condSignal(func) {
				const index = func + emnapiTSFN.offset.cond;
				const i32a = emnapiTSFN.i32(index + 4);
				Atomics.add(i32a, index >>> 2, 1);
				Atomics.notify(i32a, index >>> 2, 1);
			},
			getMutex(func) {
				return {
					lock: () => emnapiTSFN.mutexLock(func),
					unlock: () => emnapiTSFN.mutexUnlock(func),
					execute: (fn) => emnapiTSFN.mutexExecute(func, fn)
				};
			},
			getCond(func) {
				return {
					wait: () => emnapiTSFN.condWait(func),
					signal: () => emnapiTSFN.condSignal(func)
				};
			},
			getQueueSize(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.queue_size, true);
			},
			addQueueSize(func) {
				const offset = emnapiTSFN.offset.queue_size;
				let arr, index;
				arr = emnapiTSFN.u32(func + offset + 4);
				index = func + offset >>> 2;
				Atomics.add(arr, index, 1);
			},
			subQueueSize(func) {
				const offset = emnapiTSFN.offset.queue_size;
				let arr, index;
				arr = emnapiTSFN.u32(func + offset + 4);
				index = func + offset >>> 2;
				Atomics.sub(arr, index, 1);
			},
			getThreadCount(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.thread_count, true);
			},
			addThreadCount(func) {
				const offset = emnapiTSFN.offset.thread_count;
				let arr, index;
				arr = emnapiTSFN.u32(func + offset + 4);
				index = func + offset >>> 2;
				Atomics.add(arr, index, 1);
			},
			subThreadCount(func) {
				const offset = emnapiTSFN.offset.thread_count;
				let arr, index;
				arr = emnapiTSFN.u32(func + offset + 4);
				index = func + offset >>> 2;
				Atomics.sub(arr, index, 1);
			},
			getState(func) {
				return Atomics.load(emnapiTSFN.i32(func + emnapiTSFN.offset.state + 4), func + emnapiTSFN.offset.state >>> 2);
			},
			setState(func, value) {
				Atomics.store(emnapiTSFN.i32(func + emnapiTSFN.offset.state + 4), func + emnapiTSFN.offset.state >>> 2, value);
			},
			getHandlesClosing(func) {
				return Atomics.load(emnapiTSFN.i8(func + emnapiTSFN.offset.handles_closing + 1), func + emnapiTSFN.offset.handles_closing);
			},
			setHandlesClosing(func, value) {
				Atomics.store(emnapiTSFN.i8(func + emnapiTSFN.offset.handles_closing + 1), func + emnapiTSFN.offset.handles_closing, value);
			},
			getDispatchState(func) {
				return Atomics.load(emnapiTSFN.u32(func + emnapiTSFN.offset.dispatch_state + 4), func + emnapiTSFN.offset.dispatch_state >>> 2);
			},
			getContext(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.context, false);
			},
			getMaxQueueSize(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.max_queue_size, true);
			},
			getEnv(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.env, false);
			},
			getCallJSCb(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.call_js_cb, false);
			},
			getRef(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.ref, false);
			},
			getResource(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.resource, false);
			},
			getFinalizeCb(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.finalize_cb, false);
			},
			getFinalizeData(func) {
				return emnapiTSFN.loadSizeTypeValue(func + emnapiTSFN.offset.finalize_data, false);
			},
			loadSizeTypeValue(offset, unsigned) {
				let ret;
				let arr;
				if (unsigned) {
					arr = emnapiTSFN.u32(offset + 4);
					ret = Atomics.load(arr, offset >>> 2);
					return ret;
				} else {
					arr = emnapiTSFN.i32(offset + 4);
					ret = Atomics.load(arr, offset >>> 2);
					return ret;
				}
			},
			storeSizeTypeValue(offset, value, unsigned) {
				let arr;
				if (unsigned) {
					arr = emnapiTSFN.u32(offset + 4);
					Atomics.store(arr, offset >>> 2, value);
					return;
				} else {
					arr = emnapiTSFN.i32(offset + 4);
					Atomics.store(arr, offset >>> 2, value >>> 0);
					return;
				}
			},
			releaseResources(func) {
				if (emnapiTSFN.getState(func) !== 2) {
					emnapiTSFN.getEnv(func);
					const envObject = emnapi_shared.emnapiEnv;
					const ref = emnapiTSFN.getRef(func);
					if (ref) emnapiCtx.getRef(ref).dispose();
					const resource = emnapiTSFN.getResource(func);
					emnapiCtx.getRef(resource).dispose();
					emnapiTSFN.ensureBufferFor(func + emnapiTSFN.offset.is_some + 1);
					GET_HEAP_DATA_VIEW().setInt8(func + emnapiTSFN.offset.is_some, 0, true);
					emnapiCtx.removeCleanupHook(envObject, emnapiTSFN.cleanup, func);
					envObject.unref();
					const asyncRefAddress = func + emnapiTSFN.offset.async_ref;
					const asyncRefOffset = asyncRefAddress >>> 2;
					const arr = emnapiTSFN.u32(asyncRefAddress + 4);
					if (Atomics.load(arr, asyncRefOffset) > 0) {
						Atomics.store(arr, asyncRefOffset, 0);
						__emnapi_runtime_keepalive_pop();
						emnapiCtx.decreaseWaitingRequestCounter();
					}
					if (emnapiNodeBinding) {
						const view = new DataView(emnapiTSFN.ensureBufferFor(func + emnapiTSFN.offset.trigger_async_id + 8));
						const asyncId = view.getFloat64(func + emnapiTSFN.offset.async_id, true);
						const triggerAsyncId = view.getFloat64(func + emnapiTSFN.offset.trigger_async_id, true);
						__emnapi_node_emit_async_destroy(asyncId, triggerAsyncId);
					}
				}
			},
			destroy(func) {
				emnapiTSFN._pendingCancels.get(func)?.();
				emnapiTSFN._pendingCancels.delete(func);
				emnapiTSFN._deferredFinalize.delete(func);
				emnapiTSFN._liveSet.delete(func);
				emnapiTSFN.destroyQueue(func);
				emnapiTSFN.releaseResources(func);
				emscripten_runtime._free(func);
			},
			emptyQueue(func) {
				const drainQueue = [];
				emnapiTSFN.mutexExecute(func, () => {
					while (emnapiTSFN.getQueueSize(func) > 0) drainQueue.push(emnapiTSFN.shiftQueue(func));
				});
				const callJsCb = emnapiTSFN.getCallJSCb(func);
				const context = emnapiTSFN.getContext(func);
				let data;
				for (let i = 0; i < drainQueue.length; i++) {
					if (emnapiCtx?.isAborted?.()) return;
					data = drainQueue[i];
					if (callJsCb) emnapiPluginCtx.wasmTable.get(callJsCb)(0, 0, context, data);
				}
			},
			maybeDelete(func) {
				emnapiTSFN.releaseResources(func);
				if (emnapiCtx?.isAborted?.()) return;
				let shouldDelete = false;
				emnapiTSFN.mutexExecute(func, () => {
					emnapiTSFN.setState(func, 2);
					shouldDelete = emnapiTSFN.getThreadCount(func) === 0;
				});
				if (shouldDelete) emnapiTSFN.destroy(func);
			},
			finalize(func) {
				if (emnapiCtx?.isAborted?.() || !emnapiTSFN._liveSet.has(func)) return;
				emnapiTSFN.getEnv(func);
				const envObject = emnapi_shared.emnapiEnv;
				emnapiCtx.openScope(envObject);
				const finalize = emnapiTSFN.getFinalizeCb(func);
				const data = emnapiTSFN.getFinalizeData(func);
				const context = emnapiTSFN.getContext(func);
				const f = () => {
					envObject.callFinalizerInternal(0, finalize, data, context);
				};
				try {
					emnapiTSFN.emptyQueue(func);
					if (emnapiCtx?.isAborted?.()) return;
					if (finalize) {
						if (emnapiNodeBinding) {
							const resource = emnapiTSFN.getResource(func);
							const resource_value = emnapiCtx.getRef(resource).get();
							const resourceObject = emnapiCtx.jsValueFromNapiValue(resource_value);
							const view = new DataView(emnapiTSFN.ensureBufferFor(func + emnapiTSFN.offset.trigger_async_id + 8));
							const asyncId = view.getFloat64(func + emnapiTSFN.offset.async_id, true);
							const triggerAsyncId = view.getFloat64(func + emnapiTSFN.offset.trigger_async_id, true);
							emnapiNodeBinding.node.makeCallback(resourceObject, f, [], {
								asyncId,
								triggerAsyncId
							});
						} else f();
					}
					if (emnapiCtx?.isAborted?.()) return;
					emnapiTSFN.maybeDelete(func);
				} finally {
					emnapiCtx.closeScope(envObject);
				}
			},
			scheduleFinalize(func) {
				if (emnapiCtx?.isAborted?.() || !emnapiTSFN._liveSet.has(func)) return;
				const runFinalize = () => {
					if (emnapiCtx?.isAborted?.() || !emnapiTSFN._liveSet.has(func)) return;
					emnapiTSFN.finalize(func);
				};
				if (typeof emnapiCtx.scheduleImmediate === "function") emnapiCtx.scheduleImmediate(runFinalize);
				else emnapiCtx.features.setImmediate(runFinalize);
			},
			cleanup(func) {
				emnapiTSFN.closeHandlesAndMaybeDelete(func, 1);
			},
			closeHandlesAndMaybeDelete(func, set_closing) {
				emnapiTSFN.getEnv(func);
				const envObject = emnapi_shared.emnapiEnv;
				emnapiCtx.openScope(envObject);
				try {
					if (set_closing) emnapiTSFN.mutexExecute(func, () => {
						emnapiTSFN.setState(func, 1);
						if (emnapiTSFN.getMaxQueueSize(func) > 0) emnapiTSFN.condSignal(func);
					});
					if (emnapiTSFN.getHandlesClosing(func)) return;
					emnapiTSFN.setHandlesClosing(func, 1);
					Atomics.store(emnapiTSFN.i32(func + emnapiTSFN.offset.async_pending + 4), func + emnapiTSFN.offset.async_pending >>> 2, 1);
					if (emnapiTSFN._dispatching.has(func)) emnapiTSFN._deferredFinalize.add(func);
					else emnapiTSFN.scheduleFinalize(func);
				} finally {
					emnapiCtx.closeScope(envObject);
				}
			},
			dispatchOne(func) {
				let data = 0;
				let popped_value = false;
				let has_more = false;
				emnapiTSFN.mutexExecute(func, () => {
					if (emnapiTSFN.getState(func) === 0) {
						let size = emnapiTSFN.getQueueSize(func);
						if (size > 0) {
							data = emnapiTSFN.shiftQueue(func);
							popped_value = true;
							const maxQueueSize = emnapiTSFN.getMaxQueueSize(func);
							if (size === maxQueueSize && maxQueueSize > 0) emnapiTSFN.condSignal(func);
							size--;
						}
						if (size === 0) {
							if (emnapiTSFN.getThreadCount(func) === 0) {
								emnapiTSFN.setState(func, 1);
								if (emnapiTSFN.getMaxQueueSize(func) > 0) emnapiTSFN.condSignal(func);
								emnapiTSFN.closeHandlesAndMaybeDelete(func, 0);
							}
						} else has_more = true;
					} else emnapiTSFN.closeHandlesAndMaybeDelete(func, 0);
				});
				if (popped_value) {
					const env = emnapiTSFN.getEnv(func);
					const envObject = emnapi_shared.emnapiEnv;
					emnapiCtx.openScope(envObject);
					const f = () => {
						envObject.callbackIntoModule(false, () => {
							const callJsCb = emnapiTSFN.getCallJSCb(func);
							const ref = emnapiTSFN.getRef(func);
							const js_callback = ref ? emnapiCtx.getRef(ref).get() : 0;
							if (callJsCb) {
								const context = emnapiTSFN.getContext(func);
								emnapiPluginCtx.wasmTable.get(callJsCb)(env, js_callback, context, data);
							} else {
								const jsCallback = js_callback ? emnapiCtx.jsValueFromNapiValue(js_callback) : null;
								if (typeof jsCallback === "function") jsCallback();
							}
						});
					};
					try {
						if (emnapiNodeBinding) {
							const resource = emnapiTSFN.getResource(func);
							const resource_value = emnapiCtx.getRef(resource).get();
							const resourceObject = emnapiCtx.jsValueFromNapiValue(resource_value);
							const view = new DataView(emnapiTSFN.ensureBufferFor(func + emnapiTSFN.offset.trigger_async_id + 8));
							emnapiNodeBinding.node.makeCallback(resourceObject, f, [], {
								asyncId: view.getFloat64(func + emnapiTSFN.offset.async_id, true),
								triggerAsyncId: view.getFloat64(func + emnapiTSFN.offset.trigger_async_id, true)
							});
						} else f();
					} finally {
						emnapiCtx.closeScope(envObject);
					}
				}
				return has_more;
			},
			dispatch(func) {
				if (emnapiCtx?.isAborted?.() || !emnapiTSFN._liveSet.has(func)) return;
				let has_more = true;
				let iterations_left = 1e3;
				const dispatchStateAddress = func + emnapiTSFN.offset.dispatch_state;
				const index = dispatchStateAddress >>> 2;
				emnapiTSFN._dispatching.add(func);
				try {
					while (has_more && --iterations_left !== 0 && !emnapiCtx?.isAborted?.() && emnapiTSFN._liveSet.has(func)) {
						Atomics.store(emnapiTSFN.u32(dispatchStateAddress + 4), index, 1);
						try {
							has_more = emnapiTSFN.dispatchOne(func);
						} catch (err) {
							if (!emnapiCtx?.isAborted?.() && emnapiTSFN._liveSet.has(func)) {
								Atomics.exchange(emnapiTSFN.u32(dispatchStateAddress + 4), index, 0);
								emnapiTSFN.send(func);
							}
							throw err;
						}
						if (emnapiCtx?.isAborted?.() || !emnapiTSFN._liveSet.has(func)) return;
						if (Atomics.exchange(emnapiTSFN.u32(dispatchStateAddress + 4), index, 0) !== 1) has_more = true;
					}
					if (has_more && !emnapiCtx?.isAborted?.() && emnapiTSFN._liveSet.has(func)) emnapiTSFN.send(func);
				} finally {
					emnapiTSFN._dispatching.delete(func);
					if (emnapiTSFN._deferredFinalize.delete(func)) emnapiTSFN.scheduleFinalize(func);
				}
			},
			enqueue(func) {
				if (emnapiCtx?.isAborted?.() || !emnapiTSFN._liveSet.has(func) || emnapiTSFN.getHandlesClosing(func)) return;
				const pending = func + emnapiTSFN.offset.async_pending;
				const scheduled = func + emnapiTSFN.offset.async_u_fd;
				const end = Math.max(pending, scheduled) + 4;
				const state = () => emnapiTSFN.i32(end);
				if (Atomics.exchange(state(), scheduled >>> 2, 1) !== 0) return;
				let done = false;
				let unregister;
				const cancelPending = () => {
					done = true;
					unregister?.();
					unregister = void 0;
					if (emnapiTSFN._pendingCancels.get(func) === cancelPending) emnapiTSFN._pendingCancels.delete(func);
				};
				const run = () => {
					if (done) return;
					cancelPending();
					if (emnapiCtx?.isAborted?.()) return;
					if (!emnapiTSFN._liveSet.has(func)) return;
					try {
						if (Atomics.exchange(state(), pending >>> 2, 0) === 0) return;
						emnapiTSFN.dispatch(func);
					} finally {
						if (!emnapiCtx?.isAborted?.() && emnapiTSFN._liveSet.has(func)) {
							Atomics.store(state(), scheduled >>> 2, 0);
							if (!emnapiTSFN.getHandlesClosing(func) && Atomics.load(state(), pending >>> 2) !== 0) emnapiTSFN.enqueue(func);
						}
					}
				};
				if (typeof emnapiCtx.registerPendingTask === "function") unregister = emnapiCtx.registerPendingTask(run);
				emnapiTSFN._pendingCancels.set(func, cancelPending);
				try {
					emnapiCtx.features.setImmediate(() => {
						if (done || emnapiCtx?.isAborted?.()) return;
						if (!emnapiTSFN._liveSet.has(func)) {
							cancelPending();
							return;
						}
						if (Atomics.load(state(), pending >>> 2) === 0) {
							cancelPending();
							Atomics.store(state(), scheduled >>> 2, 0);
							return;
						}
						try {
							emnapiCtx.features.setImmediate(run);
						} catch (err) {
							cancelPending();
							if (!emnapiCtx?.isAborted?.() && emnapiTSFN._liveSet.has(func)) Atomics.store(state(), scheduled >>> 2, 0);
							throw err;
						}
					});
				} catch (err) {
					cancelPending();
					if (!emnapiCtx?.isAborted?.() && emnapiTSFN._liveSet.has(func)) Atomics.store(state(), scheduled >>> 2, 0);
					throw err;
				}
			},
			send(func) {
				const dispatchStateAddress = func + emnapiTSFN.offset.dispatch_state;
				if ((Atomics.or(emnapiTSFN.u32(dispatchStateAddress + 4), dispatchStateAddress >>> 2, 2) & 1) === 1) return;
				const pendng = func + emnapiTSFN.offset.async_pending;
				if (Atomics.load(emnapiTSFN.i32(pendng + 4), pendng >>> 2) !== 0) {
					if (!(typeof emscripten_runtime.ENVIRONMENT_IS_PTHREAD !== "undefined" && emscripten_runtime.ENVIRONMENT_IS_PTHREAD) && !emnapiTSFN.getHandlesClosing(func)) emnapiTSFN.enqueue(func);
					return;
				}
				if (Atomics.exchange(emnapiTSFN.i32(pendng + 4), pendng >>> 2, 1) === 0) {
					if (typeof emscripten_runtime.ENVIRONMENT_IS_PTHREAD !== "undefined" && emscripten_runtime.ENVIRONMENT_IS_PTHREAD) postMessage({ __emnapi__: {
						type: "tsfn-send",
						payload: { tsfn: func }
					} });
					else emnapiTSFN.enqueue(func);
				} else if (!(typeof emscripten_runtime.ENVIRONMENT_IS_PTHREAD !== "undefined" && emscripten_runtime.ENVIRONMENT_IS_PTHREAD) && !emnapiTSFN.getHandlesClosing(func)) emnapiTSFN.enqueue(func);
			}
		};
		emnapiTSFN.init();
		emnapiPluginCtx.emnapiTSFN = emnapiTSFN;
		/**
		* @__deps _emnapi_node_emit_async_init
		* @__deps _emnapi_runtime_keepalive_push
		* @__sig ippppppppppp
		*/
		function napi_create_threadsafe_function(env, func, async_resource, async_resource_name, max_queue_size, initial_thread_count, thread_finalize_data, thread_finalize_cb, context, call_js_cb, result) {
			if (!env) return 1;
			const envObject = emnapi_shared.emnapiEnv;
			envObject.checkGCAccess();
			if (!async_resource_name) return envObject.setLastError(1);
			max_queue_size >>>= 0;
			initial_thread_count >>>= 0;
			env >>>= 0;
			thread_finalize_data >>>= 0;
			thread_finalize_cb >>>= 0;
			context >>>= 0;
			call_js_cb >>>= 0;
			max_queue_size = max_queue_size >>> 0;
			initial_thread_count = initial_thread_count >>> 0;
			if (initial_thread_count === 0) return envObject.setLastError(1);
			if (!result) return envObject.setLastError(1);
			let ref = 0;
			func >>>= 0;
			if (!func) {
				if (!call_js_cb) return envObject.setLastError(1);
			} else {
				if (typeof emnapiCtx.jsValueFromNapiValue(func) !== "function") return envObject.setLastError(1);
				ref = emnapiCtx.createReference(envObject, func, 1, 1).id;
			}
			let asyncResourceObject;
			if (async_resource) {
				asyncResourceObject = emnapiCtx.jsValueFromNapiValue(async_resource);
				if (asyncResourceObject == null) return envObject.setLastError(2);
				asyncResourceObject = Object(asyncResourceObject);
			} else asyncResourceObject = {};
			const resource = emnapiCtx.napiValueFromJsValue(asyncResourceObject);
			let asyncResourceName = emnapiCtx.jsValueFromNapiValue(async_resource_name);
			if (typeof asyncResourceName === "symbol") return envObject.setLastError(3);
			asyncResourceName = String(asyncResourceName);
			const resource_name = emnapiCtx.napiValueFromJsValue(asyncResourceName);
			const sizeofTSFN = emnapiTSFN.offset.__size__;
			let tsfn = emscripten_runtime._malloc(sizeofTSFN);
			if (!tsfn) return envObject.setLastError(9);
			tsfn >>>= 0;
			new Uint8Array(emnapiTSFN.ensureBufferFor(tsfn + sizeofTSFN)).subarray(tsfn, tsfn + sizeofTSFN).fill(0);
			const resourceRef = emnapiCtx.createReference(envObject, resource, 1, 1);
			const resource_ = resourceRef.id;
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.resource, resource_, true);
			if (!emnapiTSFN.initQueue(tsfn)) {
				emscripten_runtime._free(tsfn);
				resourceRef.dispose();
				return envObject.setLastError(9);
			}
			__emnapi_node_emit_async_init(resource, resource_name, -1, tsfn + emnapiTSFN.offset.async_id);
			GET_HEAP_DATA_VIEW().setInt8(tsfn + emnapiTSFN.offset.is_some, 1, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.thread_count, initial_thread_count, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.context, context, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.max_queue_size, max_queue_size, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.ref, ref, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.env, env, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.finalize_data, thread_finalize_data, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.finalize_cb, thread_finalize_cb, true);
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.call_js_cb, call_js_cb, true);
			emnapiCtx.addCleanupHook(envObject, emnapiTSFN.cleanup, tsfn);
			emnapiTSFN._liveSet.add(tsfn);
			envObject.ref();
			__emnapi_runtime_keepalive_push();
			emnapiCtx.increaseWaitingRequestCounter();
			GET_HEAP_DATA_VIEW().setUint32(tsfn + emnapiTSFN.offset.async_ref, 1, true);
			result >>>= 0;
			GET_HEAP_DATA_VIEW().setUint32(result, tsfn, true);
			return envObject.clearLastError();
		}
		/** @__sig ipp */
		function napi_get_threadsafe_function_context(func, result) {
			if (!func || !result) {
				emscripten_runtime.abort();
				return 1;
			}
			func >>>= 0;
			result >>>= 0;
			const context = emnapiTSFN.getContext(func);
			GET_HEAP_DATA_VIEW().setUint32(result, context, true);
			return 0;
		}
		/** @__sig ippi */
		function napi_call_threadsafe_function(func, data, mode) {
			if (!func) {
				emscripten_runtime.abort();
				return 1;
			}
			func >>>= 0;
			data >>>= 0;
			return emnapiTSFN.push(func, data, mode);
		}
		/** @__sig ip */
		function napi_acquire_threadsafe_function(func) {
			if (!func) {
				emscripten_runtime.abort();
				return 1;
			}
			func >>>= 0;
			return emnapiTSFN.mutexExecute(func, () => {
				if (emnapiTSFN.getState(func) === 0) {
					emnapiTSFN.addThreadCount(func);
					return 0;
				}
				return 16;
			});
		}
		/** @__sig ipi */
		function napi_release_threadsafe_function(func, mode) {
			if (!func) {
				emscripten_runtime.abort();
				return 1;
			}
			func >>>= 0;
			let shouldDelete = false;
			const ret = emnapiTSFN.mutexExecute(func, () => {
				if (emnapiTSFN.getThreadCount(func) === 0) return 1;
				emnapiTSFN.subThreadCount(func);
				if (emnapiTSFN.getThreadCount(func) === 0 || mode === 1) {
					if (emnapiTSFN.getState(func) === 0) {
						if (mode === 1) emnapiTSFN.setState(func, 1);
						if (emnapiTSFN.getState(func) === 1 && emnapiTSFN.getMaxQueueSize(func) > 0) emnapiTSFN.condSignal(func);
						emnapiTSFN.send(func);
					}
				}
				if (!(emnapiTSFN.getState(func) === 2 && emnapiTSFN.getThreadCount(func) === 0)) return 0;
				shouldDelete = true;
				return 0;
			});
			if (shouldDelete) emnapiTSFN.destroy(func);
			return ret;
		}
		/**
		* @__deps _emnapi_runtime_keepalive_pop
		* @__sig ipp
		*/
		function napi_unref_threadsafe_function(env, func) {
			if (!func) {
				emscripten_runtime.abort();
				return 1;
			}
			func >>>= 0;
			const asyncRefAddress = func + emnapiTSFN.offset.async_ref;
			const asyncRefOffset = asyncRefAddress >>> 2;
			const arr = emnapiTSFN.u32(asyncRefAddress + 4);
			const currentValue = Atomics.load(arr, asyncRefOffset);
			if (currentValue > 0) {
				Atomics.store(arr, asyncRefOffset, currentValue - 1);
				if (currentValue === 1) {
					__emnapi_runtime_keepalive_pop();
					emnapiCtx.decreaseWaitingRequestCounter();
				}
			}
			return 0;
		}
		/**
		* @__deps _emnapi_runtime_keepalive_push
		* @__sig ipp
		*/
		function napi_ref_threadsafe_function(env, func) {
			if (!func) {
				emscripten_runtime.abort();
				return 1;
			}
			func >>>= 0;
			const asyncRefAddress = func + emnapiTSFN.offset.async_ref;
			const asyncRefOffset = asyncRefAddress >>> 2;
			const arr = emnapiTSFN.u32(asyncRefAddress + 4);
			const currentValue = Atomics.load(arr, asyncRefOffset);
			if (!currentValue) {
				__emnapi_runtime_keepalive_push();
				emnapiCtx.increaseWaitingRequestCounter();
			}
			Atomics.store(arr, asyncRefOffset, currentValue + 1);
			return 0;
		}
		exports.napi_acquire_threadsafe_function = napi_acquire_threadsafe_function;
		exports.napi_call_threadsafe_function = napi_call_threadsafe_function;
		exports.napi_create_threadsafe_function = napi_create_threadsafe_function;
		exports.napi_get_threadsafe_function_context = napi_get_threadsafe_function_context;
		exports.napi_ref_threadsafe_function = napi_ref_threadsafe_function;
		exports.napi_release_threadsafe_function = napi_release_threadsafe_function;
		exports.napi_unref_threadsafe_function = napi_unref_threadsafe_function;
		return exports;
	})({}, emnapiPluginCtx, emnapiPluginCtx);
	return { importObject: (original) => {
		Object.assign(original.napi, mod);
	} };
}
const withContextCompat = (plugin) => {
	const compatPlugin = (ctx) => {
		if (ctx !== null && typeof ctx === "object") {
			if (!("addonModule" in ctx) && "napiModule" in ctx) Object.defineProperty(ctx, "addonModule", {
				get: () => ctx.napiModule,
				enumerable: false,
				configurable: true
			});
			if (typeof ctx.GET_HEAP_DATA_VIEW !== "function") {
				let view;
				Object.defineProperty(ctx, "GET_HEAP_DATA_VIEW", {
					value: () => {
						const buffer = ctx.wasmMemory.buffer;
						return view !== void 0 && view.buffer === buffer ? view : view = new DataView(buffer);
					},
					enumerable: false,
					configurable: true,
					writable: true
				});
			}
		}
		return plugin(ctx);
	};
	Object.defineProperty(compatPlugin, "name", { value: plugin.name });
	return compatPlugin;
};
const emnapiAsyncWorkPlugin = withContextCompat(asyncWork);
const emnapiTSFNPlugin = withContextCompat(threadsafeFunction);
// ../../../node_modules/.store/@tybys-wasm-util-npm-0.10.5-06fb949e8d/package/dist/wasm-util.esm-bundler.js
const _WebAssembly = typeof WebAssembly !== "undefined" ? WebAssembly : typeof WXWebAssembly !== "undefined" ? WXWebAssembly : void 0;
if (!_WebAssembly) throw new Error("WebAssembly is not supported in this environment");
function validateObject(value, name) {
	if (value === null || typeof value !== "object") throw new TypeError(`${name} must be an object. Received ${value === null ? "null" : typeof value}`);
}
function validateArray(value, name) {
	if (!Array.isArray(value)) throw new TypeError(`${name} must be an array. Received ${value === null ? "null" : typeof value}`);
}
function validateBoolean(value, name) {
	if (typeof value !== "boolean") throw new TypeError(`${name} must be a boolean. Received ${value === null ? "null" : typeof value}`);
}
function validateString(value, name) {
	if (typeof value !== "string") throw new TypeError(`${name} must be a string. Received ${value === null ? "null" : typeof value}`);
}
function validateFunction(value, name) {
	if (typeof value !== "function") throw new TypeError(`${name} must be a function. Received ${value === null ? "null" : typeof value}`);
}
function validateUndefined(value, name) {
	if (value !== void 0) throw new TypeError(`${name} must be undefined. Received ${value === null ? "null" : typeof value}`);
}
function isPromiseLike(obj) {
	return !!(obj && (typeof obj === "object" || typeof obj === "function") && typeof obj.then === "function");
}
function sleepBreakIf(delay, breakIf) {
	const end = Date.now() + delay;
	let ret = false;
	while (Date.now() < end) if (breakIf()) {
		ret = true;
		break;
	}
	return ret;
}
function unsharedSlice(view, start, end) {
	return typeof SharedArrayBuffer === "function" && view.buffer instanceof SharedArrayBuffer || Object.prototype.toString.call(view.buffer.constructor) === "[object SharedArrayBuffer]" ? view.slice(start, end) : view.subarray(start, end);
}
const CHAR_DOT = 46;
const CHAR_FORWARD_SLASH = 47;
const CHAR_BACKWARD_SLASH = 92;
const CHAR_COLON = 58;
const CHAR_UPPERCASE_A = 65;
const CHAR_UPPERCASE_Z = 90;
const CHAR_LOWERCASE_A = 97;
const CHAR_LOWERCASE_Z = 122;
function isPathSeparatorWin(code) {
	return code === CHAR_FORWARD_SLASH || code === CHAR_BACKWARD_SLASH;
}
function isWindowsDeviceRoot(code) {
	return code >= CHAR_UPPERCASE_A && code <= CHAR_UPPERCASE_Z || code >= CHAR_LOWERCASE_A && code <= CHAR_LOWERCASE_Z;
}
const _isWin32 = typeof process !== "undefined" && process.platform === "win32";
/**
* Windows variant of `resolve()`. Mirrors Node's `path.win32.resolve`
* semantics enough for the WASI shim's needs (drive-letter absolutes
* + UNC paths + per-drive cwd lookups via `process.env`/`process.cwd`).
*
* Why this is needed: on Windows, `FileDescriptor.realPath` is the
* host realpath returned by `fs.realpathSync(realPath, 'utf8')` — the
* backslash form `D:\…`. The POSIX-only `resolveImpl` below only
* treats `/` as a separator, reads `D` as non-`/`, decides realPath
* is "relative", and produces a garbage joined path. Downstream
* `fs.openSync(garbage)` then returns `EINVAL` and the WASI caller
* sees a permanent failure. This function gives us the correct
* Windows-style resolution without taking a Node-only `path` import
* (which would break browser bundles of this package).
*
* Cribbed from Node's `lib/path.js` `win32.resolve()` (MIT-licensed),
* trimmed to what WASI realpath resolution actually exercises.
*/
function resolveWin32(args) {
	let resolvedDevice = "";
	let resolvedTail = "";
	let resolvedAbsolute = false;
	for (let i = args.length - 1; i >= -1; i--) {
		let path;
		if (i >= 0) {
			path = args[i];
			validateString(path, "path");
			if (path.length === 0) continue;
		} else if (resolvedDevice.length === 0) path = typeof process !== "undefined" && typeof process.cwd === "function" ? process.cwd() : "";
		else {
			const envKey = `=${resolvedDevice}`;
			const env = typeof process !== "undefined" ? process.env : void 0;
			path = env && typeof env[envKey] === "string" ? env[envKey] : typeof process !== "undefined" && typeof process.cwd === "function" ? process.cwd() : "";
			if (path === void 0 || path.slice(0, 2).toLowerCase() !== resolvedDevice.toLowerCase() && path.charCodeAt(2) === CHAR_BACKWARD_SLASH) path = `${resolvedDevice}\\`;
		}
		const len = path.length;
		let rootEnd = 0;
		let device = "";
		let isAbsolute = false;
		const code = path.charCodeAt(0);
		if (len === 1) {
			if (isPathSeparatorWin(code)) {
				rootEnd = 1;
				isAbsolute = true;
			}
		} else if (isPathSeparatorWin(code)) {
			isAbsolute = true;
			if (isPathSeparatorWin(path.charCodeAt(1))) {
				let j = 2;
				let last = j;
				while (j < len && !isPathSeparatorWin(path.charCodeAt(j))) j++;
				if (j < len && j !== last) {
					const firstPart = path.slice(last, j);
					last = j;
					while (j < len && isPathSeparatorWin(path.charCodeAt(j))) j++;
					if (j < len && j !== last) {
						last = j;
						while (j < len && !isPathSeparatorWin(path.charCodeAt(j))) j++;
						if (j === len || j !== last) {
							device = `\\\\${firstPart}\\${path.slice(last, j)}`;
							rootEnd = j;
						}
					}
				}
			} else rootEnd = 1;
		} else if (isWindowsDeviceRoot(code) && path.charCodeAt(1) === CHAR_COLON) {
			device = path.slice(0, 2);
			rootEnd = 2;
			if (len > 2 && isPathSeparatorWin(path.charCodeAt(2))) {
				isAbsolute = true;
				rootEnd = 3;
			}
		}
		if (device.length > 0) {
			if (resolvedDevice.length > 0) {
				if (device.toLowerCase() !== resolvedDevice.toLowerCase()) continue;
			} else resolvedDevice = device;
		}
		if (resolvedAbsolute) {
			if (resolvedDevice.length > 0) break;
		} else {
			resolvedTail = `${path.slice(rootEnd)}\\${resolvedTail}`;
			resolvedAbsolute = isAbsolute;
			if (isAbsolute && resolvedDevice.length > 0) break;
		}
	}
	resolvedTail = normalizeString(resolvedTail, !resolvedAbsolute, "\\", isPathSeparatorWin);
	return resolvedDevice + (resolvedAbsolute ? "\\" : "") + resolvedTail || ".";
}
function isPosixPathSeparator(code) {
	return code === CHAR_FORWARD_SLASH;
}
function normalizeString(path, allowAboveRoot, separator, isPathSeparator) {
	let res = "";
	let lastSegmentLength = 0;
	let lastSlash = -1;
	let dots = 0;
	let code = 0;
	for (let i = 0; i <= path.length; ++i) {
		if (i < path.length) code = path.charCodeAt(i);
		else if (isPathSeparator(code)) break;
		else code = CHAR_FORWARD_SLASH;
		if (isPathSeparator(code)) {
			if (lastSlash === i - 1 || dots === 1);
			else if (dots === 2) {
				if (res.length < 2 || lastSegmentLength !== 2 || res.charCodeAt(res.length - 1) !== CHAR_DOT || res.charCodeAt(res.length - 2) !== CHAR_DOT) {
					if (res.length > 2) {
						const lastSlashIndex = res.indexOf(separator);
						if (lastSlashIndex === -1) {
							res = "";
							lastSegmentLength = 0;
						} else {
							res = res.slice(0, lastSlashIndex);
							lastSegmentLength = res.length - 1 - res.indexOf(separator);
						}
						lastSlash = i;
						dots = 0;
						continue;
					} else if (res.length !== 0) {
						res = "";
						lastSegmentLength = 0;
						lastSlash = i;
						dots = 0;
						continue;
					}
				}
				if (allowAboveRoot) {
					res += res.length > 0 ? `${separator}..` : "..";
					lastSegmentLength = 2;
				}
			} else {
				if (res.length > 0) res += `${separator}${path.slice(lastSlash + 1, i)}`;
				else res = path.slice(lastSlash + 1, i);
				lastSegmentLength = i - lastSlash - 1;
			}
			lastSlash = i;
			dots = 0;
		} else if (code === CHAR_DOT && dots !== -1) ++dots;
		else dots = -1;
	}
	return res;
}
function resolve(...args) {
	if (_isWin32) return resolveWin32(args);
	let resolvedPath = "";
	let resolvedAbsolute = false;
	for (let i = args.length - 1; i >= -1 && !resolvedAbsolute; i--) {
		const path = i >= 0 ? args[i] : "/";
		validateString(path, "path");
		if (path.length === 0) continue;
		resolvedPath = `${path}/${resolvedPath}`;
		resolvedAbsolute = path.charCodeAt(0) === CHAR_FORWARD_SLASH;
	}
	resolvedPath = normalizeString(resolvedPath, !resolvedAbsolute, "/", isPosixPathSeparator);
	if (resolvedAbsolute) return `/${resolvedPath}`;
	return resolvedPath.length > 0 ? resolvedPath : ".";
}
const WasiRights = {
	FD_DATASYNC: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(0),
	FD_READ: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(1),
	FD_SEEK: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(2),
	FD_FDSTAT_SET_FLAGS: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(3),
	FD_SYNC: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(4),
	FD_TELL: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(5),
	FD_WRITE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(6),
	FD_ADVISE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(7),
	FD_ALLOCATE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(8),
	PATH_CREATE_DIRECTORY: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(9),
	PATH_CREATE_FILE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(10),
	PATH_LINK_SOURCE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(11),
	PATH_LINK_TARGET: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(12),
	PATH_OPEN: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(13),
	FD_READDIR: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(14),
	PATH_READLINK: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(15),
	PATH_RENAME_SOURCE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(16),
	PATH_RENAME_TARGET: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(17),
	PATH_FILESTAT_GET: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(18),
	PATH_FILESTAT_SET_SIZE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(19),
	PATH_FILESTAT_SET_TIMES: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(20),
	FD_FILESTAT_GET: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(21),
	FD_FILESTAT_SET_SIZE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(22),
	FD_FILESTAT_SET_TIMES: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(23),
	PATH_SYMLINK: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(24),
	PATH_REMOVE_DIRECTORY: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(25),
	PATH_UNLINK_FILE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(26),
	POLL_FD_READWRITE: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(27),
	SOCK_SHUTDOWN: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(28),
	SOCK_ACCEPT: /*#__PURE__*/ BigInt(1) << /*#__PURE__*/ BigInt(29)
};
function strerror(errno) {
	switch (errno) {
		case 0: return "Success";
		case 1: return "Argument list too long";
		case 2: return "Permission denied";
		case 3: return "Address in use";
		case 4: return "Address not available";
		case 5: return "Address family not supported by protocol";
		case 6: return "Resource temporarily unavailable";
		case 7: return "Operation already in progress";
		case 8: return "Bad file descriptor";
		case 9: return "Bad message";
		case 10: return "Resource busy";
		case 11: return "Operation canceled";
		case 12: return "No child process";
		case 13: return "Connection aborted";
		case 14: return "Connection refused";
		case 15: return "Connection reset by peer";
		case 16: return "Resource deadlock would occur";
		case 17: return "Destination address required";
		case 18: return "Domain error";
		case 19: return "Quota exceeded";
		case 20: return "File exists";
		case 21: return "Bad address";
		case 22: return "File too large";
		case 23: return "Host is unreachable";
		case 24: return "Identifier removed";
		case 25: return "Illegal byte sequence";
		case 26: return "Operation in progress";
		case 27: return "Interrupted system call";
		case 28: return "Invalid argument";
		case 29: return "I/O error";
		case 30: return "Socket is connected";
		case 31: return "Is a directory";
		case 32: return "Symbolic link loop";
		case 33: return "No file descriptors available";
		case 34: return "Too many links";
		case 35: return "Message too large";
		case 36: return "Multihop attempted";
		case 37: return "Filename too long";
		case 38: return "Network is down";
		case 39: return "Connection reset by network";
		case 40: return "Network unreachable";
		case 41: return "Too many files open in system";
		case 42: return "No buffer space available";
		case 43: return "No such device";
		case 44: return "No such file or directory";
		case 45: return "Exec format error";
		case 46: return "No locks available";
		case 47: return "Link has been severed";
		case 48: return "Out of memory";
		case 49: return "No message of the desired type";
		case 50: return "Protocol not available";
		case 51: return "No space left on device";
		case 52: return "Function not implemented";
		case 53: return "Socket not connected";
		case 54: return "Not a directory";
		case 55: return "Directory not empty";
		case 56: return "State not recoverable";
		case 57: return "Not a socket";
		case 58: return "Not supported";
		case 59: return "Not a tty";
		case 60: return "No such device or address";
		case 61: return "Value too large for data type";
		case 62: return "Previous owner died";
		case 63: return "Operation not permitted";
		case 64: return "Broken pipe";
		case 65: return "Protocol error";
		case 66: return "Protocol not supported";
		case 67: return "Protocol wrong type for socket";
		case 68: return "Result not representable";
		case 69: return "Read-only file system";
		case 70: return "Invalid seek";
		case 71: return "No such process";
		case 72: return "Stale file handle";
		case 73: return "Operation timed out";
		case 74: return "Text file busy";
		case 75: return "Cross-device link";
		case 76: return "Capabilities insufficient";
		default: return "Unknown error";
	}
}
var WasiError = class extends Error {
	constructor(message, errno) {
		super(message);
		this.errno = errno;
	}
	getErrorMessage() {
		return strerror(this.errno);
	}
};
Object.defineProperty(WasiError.prototype, "name", {
	configurable: true,
	writable: true,
	value: "WasiError"
});
const RIGHTS_ALL = WasiRights.FD_DATASYNC | WasiRights.FD_READ | WasiRights.FD_SEEK | WasiRights.FD_FDSTAT_SET_FLAGS | WasiRights.FD_SYNC | WasiRights.FD_TELL | WasiRights.FD_WRITE | WasiRights.FD_ADVISE | WasiRights.FD_ALLOCATE | WasiRights.PATH_CREATE_DIRECTORY | WasiRights.PATH_CREATE_FILE | WasiRights.PATH_LINK_SOURCE | WasiRights.PATH_LINK_TARGET | WasiRights.PATH_OPEN | WasiRights.FD_READDIR | WasiRights.PATH_READLINK | WasiRights.PATH_RENAME_SOURCE | WasiRights.PATH_RENAME_TARGET | WasiRights.PATH_FILESTAT_GET | WasiRights.PATH_FILESTAT_SET_SIZE | WasiRights.PATH_FILESTAT_SET_TIMES | WasiRights.FD_FILESTAT_GET | WasiRights.FD_FILESTAT_SET_TIMES | WasiRights.FD_FILESTAT_SET_SIZE | WasiRights.PATH_SYMLINK | WasiRights.PATH_UNLINK_FILE | WasiRights.PATH_REMOVE_DIRECTORY | WasiRights.POLL_FD_READWRITE | WasiRights.SOCK_SHUTDOWN | WasiRights.SOCK_ACCEPT;
const BLOCK_DEVICE_BASE = RIGHTS_ALL;
const BLOCK_DEVICE_INHERITING = RIGHTS_ALL;
const CHARACTER_DEVICE_BASE = RIGHTS_ALL;
const CHARACTER_DEVICE_INHERITING = RIGHTS_ALL;
const REGULAR_FILE_BASE = WasiRights.FD_DATASYNC | WasiRights.FD_READ | WasiRights.FD_SEEK | WasiRights.FD_FDSTAT_SET_FLAGS | WasiRights.FD_SYNC | WasiRights.FD_TELL | WasiRights.FD_WRITE | WasiRights.FD_ADVISE | WasiRights.FD_ALLOCATE | WasiRights.FD_FILESTAT_GET | WasiRights.FD_FILESTAT_SET_SIZE | WasiRights.FD_FILESTAT_SET_TIMES | WasiRights.POLL_FD_READWRITE;
const REGULAR_FILE_INHERITING = /*#__PURE__*/ BigInt(0);
const DIRECTORY_BASE = WasiRights.FD_FDSTAT_SET_FLAGS | WasiRights.FD_SYNC | WasiRights.FD_ADVISE | WasiRights.PATH_CREATE_DIRECTORY | WasiRights.PATH_CREATE_FILE | WasiRights.PATH_LINK_SOURCE | WasiRights.PATH_LINK_TARGET | WasiRights.PATH_OPEN | WasiRights.FD_READDIR | WasiRights.PATH_READLINK | WasiRights.PATH_RENAME_SOURCE | WasiRights.PATH_RENAME_TARGET | WasiRights.PATH_FILESTAT_GET | WasiRights.PATH_FILESTAT_SET_SIZE | WasiRights.PATH_FILESTAT_SET_TIMES | WasiRights.FD_FILESTAT_GET | WasiRights.FD_FILESTAT_SET_TIMES | WasiRights.PATH_SYMLINK | WasiRights.PATH_UNLINK_FILE | WasiRights.PATH_REMOVE_DIRECTORY | WasiRights.POLL_FD_READWRITE;
const DIRECTORY_INHERITING = DIRECTORY_BASE | REGULAR_FILE_BASE;
const SOCKET_BASE = WasiRights.FD_READ | WasiRights.FD_FDSTAT_SET_FLAGS | WasiRights.FD_WRITE | WasiRights.FD_FILESTAT_GET | WasiRights.POLL_FD_READWRITE | WasiRights.SOCK_SHUTDOWN;
const SOCKET_INHERITING = RIGHTS_ALL;
const TTY_BASE = WasiRights.FD_READ | WasiRights.FD_FDSTAT_SET_FLAGS | WasiRights.FD_WRITE | WasiRights.FD_FILESTAT_GET | WasiRights.POLL_FD_READWRITE;
const TTY_INHERITING = /*#__PURE__*/ BigInt(0);
function getRights(stdio, fd, flags, type) {
	const ret = {
		base: BigInt(0),
		inheriting: BigInt(0)
	};
	if (type === 0) throw new WasiError("Unknown file type", 28);
	switch (type) {
		case 4:
			ret.base = REGULAR_FILE_BASE;
			ret.inheriting = REGULAR_FILE_INHERITING;
			break;
		case 3:
			ret.base = DIRECTORY_BASE;
			ret.inheriting = DIRECTORY_INHERITING;
			break;
		case 6:
		case 5:
			ret.base = SOCKET_BASE;
			ret.inheriting = SOCKET_INHERITING;
			break;
		case 2:
			if (stdio.indexOf(fd) !== -1) {
				ret.base = TTY_BASE;
				ret.inheriting = TTY_INHERITING;
			} else {
				ret.base = CHARACTER_DEVICE_BASE;
				ret.inheriting = CHARACTER_DEVICE_INHERITING;
			}
			break;
		case 1:
			ret.base = BLOCK_DEVICE_BASE;
			ret.inheriting = BLOCK_DEVICE_INHERITING;
			break;
		default:
			ret.base = BigInt(0);
			ret.inheriting = BigInt(0);
	}
	const read_or_write_only = flags & 3;
	if (read_or_write_only === 0) ret.base &= ~WasiRights.FD_WRITE;
	else if (read_or_write_only === 1) ret.base &= ~WasiRights.FD_READ;
	return ret;
}
function concatBuffer(buffers, size) {
	let total = 0;
	if (typeof size === "number" && size >= 0) total = size;
	else for (let i = 0; i < buffers.length; i++) {
		const buffer = buffers[i];
		total += buffer.length;
	}
	let pos = 0;
	const ret = new Uint8Array(total);
	for (let i = 0; i < buffers.length; i++) {
		const buffer = buffers[i];
		ret.set(buffer, pos);
		pos += buffer.length;
	}
	return ret;
}
var FileDescriptor = class {
	constructor(id, fd, path, realPath, type, rightsBase, rightsInheriting, preopen) {
		this.id = id;
		this.fd = fd;
		this.path = path;
		this.realPath = realPath;
		this.type = type;
		this.rightsBase = rightsBase;
		this.rightsInheriting = rightsInheriting;
		this.preopen = preopen;
		this.pos = BigInt(0);
		this.size = BigInt(0);
	}
	seek(offset, whence) {
		let seekOffset;
		try {
			seekOffset = BigInt(offset);
		} catch (_) {
			throw new WasiError("Invalid seek offset", 28);
		}
		let position;
		if (whence === 0) position = seekOffset;
		else if (whence === 1) position = BigInt(this.pos) + seekOffset;
		else if (whence === 2) position = BigInt(this.size) + seekOffset;
		else throw new WasiError("Unknown whence", 29);
		if (position < BigInt(0)) throw new WasiError("Invalid seek offset", 28);
		this.pos = position;
		return position;
	}
};
var StandardOutput = class extends FileDescriptor {
	constructor(log, id, fd, path, realPath, type, rightsBase, rightsInheriting, preopen) {
		super(id, fd, path, realPath, type, rightsBase, rightsInheriting, preopen);
		this._log = log;
		this._buf = null;
	}
	write(buffer) {
		const originalBuffer = buffer;
		if (this._buf) {
			buffer = concatBuffer([this._buf, buffer]);
			this._buf = null;
		}
		if (buffer.indexOf(10) === -1) {
			this._buf = buffer;
			return originalBuffer.byteLength;
		}
		let written = 0;
		let lastBegin = 0;
		let index;
		while ((index = buffer.indexOf(10, written)) !== -1) {
			const str = new TextDecoder().decode(buffer.subarray(lastBegin, index));
			this._log(str);
			written += index - lastBegin + 1;
			lastBegin = index + 1;
		}
		if (written < buffer.length) this._buf = buffer.slice(written);
		return originalBuffer.byteLength;
	}
};
function toFileType(stat) {
	if (stat.isBlockDevice()) return 1;
	if (stat.isCharacterDevice()) return 2;
	if (stat.isDirectory()) return 3;
	if (stat.isSocket()) return 6;
	if (stat.isFile()) return 4;
	if (stat.isSymbolicLink()) return 7;
	return 0;
}
function toFileStat(view, buf, stat) {
	view.setBigUint64(buf, stat.dev, true);
	view.setBigUint64(buf + 8, stat.ino, true);
	view.setBigUint64(buf + 16, BigInt(toFileType(stat)), true);
	view.setBigUint64(buf + 24, stat.nlink, true);
	view.setBigUint64(buf + 32, stat.size, true);
	view.setBigUint64(buf + 40, stat.atimeMs * BigInt(1e6), true);
	view.setBigUint64(buf + 48, stat.mtimeMs * BigInt(1e6), true);
	view.setBigUint64(buf + 56, stat.ctimeMs * BigInt(1e6), true);
}
var FileDescriptorTable = class {
	constructor(options) {
		this.used = 0;
		this.size = options.size;
		this.fds = Array(options.size);
		this.stdio = [
			options.in,
			options.out,
			options.err
		];
		this.print = options.print;
		this.printErr = options.printErr;
		this.insertStdio(options.in, 0, "<stdin>");
		this.insertStdio(options.out, 1, "<stdout>");
		this.insertStdio(options.err, 2, "<stderr>");
	}
	insertStdio(fd, expected, name) {
		const type = 2;
		const { base, inheriting } = getRights(this.stdio, fd, 2, type);
		const wrap = this.insert(fd, name, name, type, base, inheriting, 0);
		if (wrap.id !== expected) throw new WasiError(`id: ${wrap.id} !== expected: ${expected}`, 8);
		return wrap;
	}
	insert(fd, mappedPath, realPath, type, rightsBase, rightsInheriting, preopen) {
		var _a, _b;
		let index = -1;
		if (this.used >= this.size) {
			const newSize = this.size * 2;
			this.fds.length = newSize;
			index = this.size;
			this.size = newSize;
		} else for (let i = 0; i < this.size; ++i) if (this.fds[i] == null) {
			index = i;
			break;
		}
		let entry;
		if (mappedPath === "<stdout>") entry = new StandardOutput((_a = this.print) !== null && _a !== void 0 ? _a : console.log, index, fd, mappedPath, realPath, type, rightsBase, rightsInheriting, preopen);
		else if (mappedPath === "<stderr>") entry = new StandardOutput((_b = this.printErr) !== null && _b !== void 0 ? _b : console.error, index, fd, mappedPath, realPath, type, rightsBase, rightsInheriting, preopen);
		else entry = new FileDescriptor(index, fd, mappedPath, realPath, type, rightsBase, rightsInheriting, preopen);
		this.fds[index] = entry;
		this.used++;
		return entry;
	}
	get(id, base, inheriting) {
		if (id >= this.size) throw new WasiError("Invalid fd", 8);
		const entry = this.fds[id];
		if (!entry || entry.id !== id) throw new WasiError("Bad file descriptor", 8);
		if ((~entry.rightsBase & base) !== BigInt(0) || (~entry.rightsInheriting & inheriting) !== BigInt(0)) throw new WasiError("Capabilities insufficient", 76);
		return entry;
	}
	remove(id) {
		if (id >= this.size) throw new WasiError("Invalid fd", 8);
		const entry = this.fds[id];
		if (!entry || entry.id !== id) throw new WasiError("Bad file descriptor", 8);
		this.fds[id] = void 0;
		this.used--;
	}
};
var SyncTable = class extends FileDescriptorTable {
	constructor(options) {
		super(options);
		this.fs = options.fs;
	}
	getFileTypeByFd(fd) {
		return toFileType(this.fs.fstatSync(fd, { bigint: true }));
	}
	insertPreopen(fd, mappedPath, realPath) {
		const type = this.getFileTypeByFd(fd);
		if (type !== 3) throw new WasiError(`Preopen not dir: ["${mappedPath}", "${realPath}"]`, 54);
		const result = getRights(this.stdio, fd, 0, type);
		return this.insert(fd, mappedPath, realPath, type, result.base, result.inheriting, 1);
	}
	renumber(dst, src) {
		if (dst === src) return;
		if (dst >= this.size || src >= this.size) throw new WasiError("Invalid fd", 8);
		const dstEntry = this.fds[dst];
		const srcEntry = this.fds[src];
		if (!dstEntry || !srcEntry || dstEntry.id !== dst || srcEntry.id !== src) throw new WasiError("Invalid fd", 8);
		this.fs.closeSync(dstEntry.fd);
		this.fds[dst] = this.fds[src];
		this.fds[dst].id = dst;
		this.fds[src] = void 0;
		this.used--;
	}
};
var AsyncTable = class extends FileDescriptorTable {
	constructor(options) {
		super(options);
	}
	async getFileTypeByFd(fd) {
		return toFileType(await fd.stat({ bigint: true }));
	}
	async insertPreopen(fd, mappedPath, realPath) {
		const type = await this.getFileTypeByFd(fd);
		if (type !== 3) throw new WasiError(`Preopen not dir: ["${mappedPath}", "${realPath}"]`, 54);
		const result = getRights(this.stdio, fd.fd, 0, type);
		return this.insert(fd, mappedPath, realPath, type, result.base, result.inheriting, 1);
	}
	async renumber(dst, src) {
		if (dst === src) return;
		if (dst >= this.size || src >= this.size) throw new WasiError("Invalid fd", 8);
		const dstEntry = this.fds[dst];
		const srcEntry = this.fds[src];
		if (!dstEntry || !srcEntry || dstEntry.id !== dst || srcEntry.id !== src) throw new WasiError("Invalid fd", 8);
		await dstEntry.fd.close();
		this.fds[dst] = this.fds[src];
		this.fds[dst].id = dst;
		this.fds[src] = void 0;
		this.used--;
	}
};
/** @public */
const WebAssemblyMemory = /*#__PURE__*/ (function() {
	return _WebAssembly.Memory;
})();
/** @public */
var Memory = class extends WebAssemblyMemory {
	constructor(descriptor) {
		super(descriptor);
	}
	get HEAP8() {
		return new Int8Array(super.buffer);
	}
	get HEAPU8() {
		return new Uint8Array(super.buffer);
	}
	get HEAP16() {
		return new Int16Array(super.buffer);
	}
	get HEAPU16() {
		return new Uint16Array(super.buffer);
	}
	get HEAP32() {
		return new Int32Array(super.buffer);
	}
	get HEAPU32() {
		return new Uint32Array(super.buffer);
	}
	get HEAP64() {
		return new BigInt64Array(super.buffer);
	}
	get HEAPU64() {
		return new BigUint64Array(super.buffer);
	}
	get HEAPF32() {
		return new Float32Array(super.buffer);
	}
	get HEAPF64() {
		return new Float64Array(super.buffer);
	}
	get view() {
		return new DataView(super.buffer);
	}
};
/** @public */
function extendMemory(memory) {
	if (Object.getPrototypeOf(memory) === _WebAssembly.Memory.prototype) Object.setPrototypeOf(memory, Memory.prototype);
	return memory;
}
function checkWebAssemblyFunction() {
	const WebAssemblyFunction = _WebAssembly.Function;
	if (typeof WebAssemblyFunction !== "function") throw new Error("WebAssembly.Function is not supported in this environment. If you are using V8 based browser like Chrome, try to specify --js-flags=\"--wasm-staging --experimental-wasm-stack-switching\"");
	return WebAssemblyFunction;
}
/** @public */
function wrapAsyncImport(f, parameterType, returnType) {
	const WebAssemblyFunction = checkWebAssemblyFunction();
	if (typeof f !== "function") throw new TypeError("Function required");
	const parameters = parameterType.slice(0);
	parameters.unshift("externref");
	return new WebAssemblyFunction({
		parameters,
		results: returnType
	}, f, { suspending: "first" });
}
const _isWin32Flags = typeof process !== "undefined" && process.platform === "win32";
function _toWinOpenFlags(f) {
	let r = f & 3;
	if ((f & 64) !== 0) r |= 256;
	if ((f & 128) !== 0) r |= 1024;
	if ((f & 512) !== 0) r |= 512;
	if ((f & 1024) !== 0) r |= 8;
	return r;
}
function copyMemory(targets, src) {
	if (targets.length === 0 || src.length === 0) return 0;
	let copied = 0;
	let left = src.length - copied;
	for (let i = 0; i < targets.length; ++i) {
		const target = targets[i];
		if (left < target.length) {
			target.set(src.subarray(copied, copied + left), 0);
			copied += left;
			left = 0;
			return copied;
		}
		target.set(src.subarray(copied, copied + target.length), 0);
		copied += target.length;
		left -= target.length;
	}
	return copied;
}
const _memory = /* @__PURE__ */ new WeakMap();
const _wasi = /* @__PURE__ */ new WeakMap();
const _fs = /* @__PURE__ */ new WeakMap();
function ensureMemoryFor(memory, end) {
	let buffer = memory.buffer;
	if (end > buffer.byteLength) {
		memory.grow(0);
		buffer = memory.buffer;
	}
	return buffer;
}
function getMemory(wasi, end = 0) {
	const memory = _memory.get(wasi);
	ensureMemoryFor(memory, end);
	return memory;
}
function getFs(wasi) {
	const fs = _fs.get(wasi);
	if (!fs) throw new Error("filesystem is unavailable");
	return fs;
}
function handleError(err) {
	if (err instanceof WasiError) {
		console.warn(err);
		return err.errno;
	}
	switch (err.code) {
		case "ENOENT": return 44;
		case "EBADF": return 8;
		case "EINVAL": return 28;
		case "EPERM": return 63;
		case "EPROTO": return 65;
		case "EEXIST": return 20;
		case "ENOTDIR": return 54;
		case "EMFILE": return 33;
		case "EACCES": return 2;
		case "EISDIR": return 31;
		case "ENOTEMPTY": return 55;
		case "ENOSYS": return 52;
	}
	throw err;
}
function defineName(name, f) {
	Object.defineProperty(f, "name", { value: name });
	return f;
}
function tryCall(f, wasi, args) {
	let r;
	try {
		r = f.apply(wasi, args);
	} catch (err) {
		return handleError(err);
	}
	if (isPromiseLike(r)) return r.then((_) => _, handleError);
	return r;
}
function syscallWrap(self, name, f) {
	let debug = false;
	const NODE_DEBUG_NATIVE = (() => {
		try {
			return process.env.NODE_DEBUG_NATIVE;
		} catch (_) {
			return;
		}
	})();
	if (typeof NODE_DEBUG_NATIVE === "string" && NODE_DEBUG_NATIVE.split(",").includes("wasi")) debug = true;
	return debug ? defineName(name, function() {
		const args = Array.prototype.slice.call(arguments);
		let debugArgs = [`${name}(${Array.from({ length: arguments.length }).map(() => "%d").join(", ")})`];
		debugArgs = debugArgs.concat(args);
		console.debug.apply(console, debugArgs);
		return tryCall(f, self, args);
	}) : defineName(name, function() {
		return tryCall(f, self, arguments);
	});
}
function resolvePathSync(fs, fileDescriptor, path, flags) {
	let resolvedPath = resolve(fileDescriptor.realPath, path);
	if ((flags & 1) === 1) try {
		resolvedPath = fs.readlinkSync(resolvedPath);
	} catch (err) {
		if (err.code !== "EINVAL" && err.code !== "ENOENT") throw err;
	}
	return resolvedPath;
}
async function resolvePathAsync(fs, fileDescriptor, path, flags) {
	let resolvedPath = resolve(fileDescriptor.realPath, path);
	if ((flags & 1) === 1) try {
		resolvedPath = await fs.promises.readlink(resolvedPath);
	} catch (err) {
		if (err.code !== "EINVAL" && err.code !== "ENOENT") throw err;
	}
	return resolvedPath;
}
const encoder = /*#__PURE__*/ new TextEncoder();
const decoder = /*#__PURE__*/ new TextDecoder();
const INT64_MAX = (BigInt(1) << BigInt(63)) - BigInt(1);
const NANOSECONDS_PER_SECOND = BigInt(1e9);
function nanosecondsToSeconds(nanoseconds) {
	const seconds = nanoseconds / NANOSECONDS_PER_SECOND;
	const remainder = nanoseconds % NANOSECONDS_PER_SECOND;
	return Number(seconds) + Number(remainder) / Number(NANOSECONDS_PER_SECOND);
}
function readStdin() {
	const value = window.prompt();
	if (value === null) return /* @__PURE__ */ new Uint8Array();
	return new TextEncoder().encode(value + "\n");
}
function validateFstFlagsOrReturn(flags) {
	return Boolean(flags & -16) || (flags & 3) === 3 || (flags & 12) === 12;
}
var WASI$1 = class WASI$1 {
	constructor(args, env, fds, asyncFs, fs, asyncify) {
		this.args_get = syscallWrap(this, "args_get", function(argv, argv_buf) {
			argv = Number(argv);
			argv_buf = Number(argv_buf);
			if (argv === 0 || argv_buf === 0) return 28;
			const args = _wasi.get(this).args;
			const argsSize = encoder.encode(args.join("\0") + "\0").length;
			const { HEAPU8, view } = getMemory(this, Math.max(argv + args.length * 4, argv_buf + argsSize));
			for (let i = 0; i < args.length; ++i) {
				const arg = args[i];
				view.setInt32(argv, argv_buf, true);
				argv += 4;
				const data = encoder.encode(arg + "\0");
				HEAPU8.set(data, argv_buf);
				argv_buf += data.length;
			}
			return 0;
		});
		this.args_sizes_get = syscallWrap(this, "args_sizes_get", function(argc, argv_buf_size) {
			argc = Number(argc);
			argv_buf_size = Number(argv_buf_size);
			if (argc === 0 || argv_buf_size === 0) return 28;
			const { view } = getMemory(this, Math.max(argc + 4, argv_buf_size + 4));
			const args = _wasi.get(this).args;
			view.setUint32(argc, args.length, true);
			view.setUint32(argv_buf_size, encoder.encode(args.join("\0") + "\0").length, true);
			return 0;
		});
		this.environ_get = syscallWrap(this, "environ_get", function(environ, environ_buf) {
			environ = Number(environ);
			environ_buf = Number(environ_buf);
			if (environ === 0 || environ_buf === 0) return 28;
			const env = _wasi.get(this).env;
			const envSize = encoder.encode(env.join("\0") + "\0").length;
			const { HEAPU8, view } = getMemory(this, Math.max(environ + env.length * 4, environ_buf + envSize));
			for (let i = 0; i < env.length; ++i) {
				const pair = env[i];
				view.setInt32(environ, environ_buf, true);
				environ += 4;
				const data = encoder.encode(pair + "\0");
				HEAPU8.set(data, environ_buf);
				environ_buf += data.length;
			}
			return 0;
		});
		this.environ_sizes_get = syscallWrap(this, "environ_sizes_get", function(len, buflen) {
			len = Number(len);
			buflen = Number(buflen);
			if (len === 0 || buflen === 0) return 28;
			const { view } = getMemory(this, Math.max(len + 4, buflen + 4));
			const wasi = _wasi.get(this);
			view.setUint32(len, wasi.env.length, true);
			view.setUint32(buflen, encoder.encode(wasi.env.join("\0") + "\0").length, true);
			return 0;
		});
		this.clock_res_get = syscallWrap(this, "clock_res_get", function(id, resolution) {
			resolution = Number(resolution);
			if (resolution === 0) return 28;
			const { view } = getMemory(this, resolution + 8);
			switch (id) {
				case 0:
					view.setBigUint64(resolution, BigInt(1e6), true);
					return 0;
				case 1:
				case 2:
				case 3:
					view.setBigUint64(resolution, BigInt(1e3), true);
					return 0;
				default: return 28;
			}
		});
		this.clock_time_get = syscallWrap(this, "clock_time_get", function(id, _percision, time) {
			time = Number(time);
			if (time === 0) return 28;
			const { view } = getMemory(this, time + 8);
			switch (id) {
				case 0:
					view.setBigUint64(time, BigInt(Date.now()) * BigInt(1e6), true);
					return 0;
				case 1:
				case 2:
				case 3: {
					const t = performance.now() / 1e3;
					const s = Math.trunc(t);
					const ms = Math.floor((t - s) * 1e3);
					const result = BigInt(s) * BigInt(1e9) + BigInt(ms) * BigInt(1e6);
					view.setBigUint64(time, result, true);
					return 0;
				}
				default: return 28;
			}
		});
		this.fd_advise = syscallWrap(this, "fd_advise", function(_fd, _offset, _len, _advice) {
			return 52;
		});
		this.fd_fdstat_get = syscallWrap(this, "fd_fdstat_get", function(fd, fdstat) {
			fdstat = Number(fdstat);
			if (fdstat === 0) return 28;
			const fileDescriptor = _wasi.get(this).fds.get(fd, BigInt(0), BigInt(0));
			const { view } = getMemory(this, fdstat + 24);
			view.setUint16(fdstat, fileDescriptor.type, true);
			view.setUint16(fdstat + 2, 0, true);
			view.setBigUint64(fdstat + 8, fileDescriptor.rightsBase, true);
			view.setBigUint64(fdstat + 16, fileDescriptor.rightsInheriting, true);
			return 0;
		});
		this.fd_fdstat_set_flags = syscallWrap(this, "fd_fdstat_set_flags", function(_fd, _flags) {
			return 52;
		});
		this.fd_fdstat_set_rights = syscallWrap(this, "fd_fdstat_set_rights", function(fd, rightsBase, rightsInheriting) {
			const fileDescriptor = _wasi.get(this).fds.get(fd, BigInt(0), BigInt(0));
			if ((rightsBase | fileDescriptor.rightsBase) > fileDescriptor.rightsBase) return 76;
			if ((rightsInheriting | fileDescriptor.rightsInheriting) > fileDescriptor.rightsInheriting) return 76;
			fileDescriptor.rightsBase = rightsBase;
			fileDescriptor.rightsInheriting = rightsInheriting;
			return 0;
		});
		this.fd_prestat_get = syscallWrap(this, "fd_prestat_get", function(fd, prestat) {
			prestat = Number(prestat);
			if (prestat === 0) return 28;
			const wasi = _wasi.get(this);
			let fileDescriptor;
			try {
				fileDescriptor = wasi.fds.get(fd, BigInt(0), BigInt(0));
			} catch (err) {
				if (err instanceof WasiError) return err.errno;
				throw err;
			}
			if (fileDescriptor.preopen !== 1) return 28;
			const { view } = getMemory(this, prestat + 8);
			view.setUint32(prestat, 0, true);
			view.setUint32(prestat + 4, encoder.encode(fileDescriptor.path).length, true);
			return 0;
		});
		this.fd_prestat_dir_name = syscallWrap(this, "fd_prestat_dir_name", function(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const fileDescriptor = _wasi.get(this).fds.get(fd, BigInt(0), BigInt(0));
			if (fileDescriptor.preopen !== 1) return 8;
			const buffer = encoder.encode(fileDescriptor.path);
			const size = buffer.length;
			if (size > path_len) return 42;
			const { HEAPU8 } = getMemory(this, path + size);
			HEAPU8.set(buffer, path);
			return 0;
		});
		this.fd_seek = syscallWrap(this, "fd_seek", function(fd, offset, whence, newOffset) {
			newOffset = Number(newOffset);
			if (newOffset === 0) return 28;
			if (fd === 0 || fd === 1 || fd === 2) return 0;
			const r = _wasi.get(this).fds.get(fd, WasiRights.FD_SEEK, BigInt(0)).seek(offset, whence);
			const { view } = getMemory(this, newOffset + 8);
			view.setBigUint64(newOffset, r, true);
			return 0;
		});
		this.fd_tell = syscallWrap(this, "fd_tell", function(fd, offset) {
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_TELL, BigInt(0));
			const pos = BigInt(fileDescriptor.pos);
			const { view } = getMemory(this, Number(offset) + 8);
			view.setBigUint64(Number(offset), pos, true);
			return 0;
		});
		this.poll_oneoff = syscallWrap(this, "poll_oneoff", function(in_ptr, out_ptr, nsubscriptions, nevents) {
			in_ptr = Number(in_ptr);
			out_ptr = Number(out_ptr);
			nevents = Number(nevents);
			nsubscriptions = Number(nsubscriptions);
			nsubscriptions = nsubscriptions >>> 0;
			if (in_ptr === 0 || out_ptr === 0 || nsubscriptions === 0 || nevents === 0) return 28;
			const { view } = getMemory(this, Math.max(in_ptr + nsubscriptions * 48, out_ptr + nsubscriptions * 32, nevents + 4));
			view.setUint32(nevents, 0, true);
			let i = 0;
			let timer_userdata = BigInt(0);
			let cur_timeout = BigInt(0);
			let has_timeout = 0;
			let min_timeout = BigInt(0);
			let sub;
			const subscriptions = Array(nsubscriptions);
			for (i = 0; i < nsubscriptions; i++) {
				sub = in_ptr + i * 48;
				const userdata = view.getBigUint64(sub, true);
				const type = view.getUint8(sub + 8);
				const clockIdOrFd = view.getUint32(sub + 16, true);
				const timeout = view.getBigUint64(sub + 24, true);
				const precision = view.getBigUint64(sub + 32, true);
				const flags = view.getUint16(sub + 40, true);
				subscriptions[i] = {
					userdata,
					type,
					u: {
						clock: {
							clock_id: clockIdOrFd,
							timeout,
							precision,
							flags
						},
						fd_readwrite: { fd: clockIdOrFd }
					}
				};
			}
			const fdevents = [];
			for (i = 0; i < nsubscriptions; i++) {
				sub = subscriptions[i];
				switch (sub.type) {
					case 0:
						if (sub.u.clock.flags === 1) {
							const now = BigInt(Date.now()) * BigInt(1e6);
							cur_timeout = sub.u.clock.timeout - now;
						} else cur_timeout = sub.u.clock.timeout;
						if (has_timeout === 0 || cur_timeout < min_timeout) {
							min_timeout = cur_timeout;
							timer_userdata = sub.userdata;
							has_timeout = 1;
						}
						break;
					case 1:
					case 2:
						fdevents.push(sub);
						break;
					default: return 28;
				}
			}
			if (fdevents.length > 0) {
				for (i = 0; i < fdevents.length; i++) {
					const fdevent = fdevents[i];
					const event = out_ptr + 32 * i;
					view.setBigUint64(event, fdevent.userdata, true);
					view.setUint32(event + 8, 52, true);
					view.setUint32(event + 12, fdevent.type, true);
					view.setBigUint64(event + 16, BigInt(0), true);
					view.setUint16(event + 24, 0, true);
					view.setUint32(nevents, 1, true);
				}
				view.setUint32(nevents, fdevents.length, true);
				return 0;
			}
			if (has_timeout) {
				sleepBreakIf(Number(min_timeout / BigInt(1e6)), () => false);
				const event = out_ptr;
				view.setBigUint64(event, timer_userdata, true);
				view.setUint32(event + 8, 0, true);
				view.setUint32(event + 12, 0, true);
				view.setUint32(nevents, 1, true);
			}
			return 0;
		});
		this.proc_exit = syscallWrap(this, "proc_exit", function(rval) {
			if (typeof process === "object" && process !== null && typeof process.exit === "function") process.exit(rval);
			return 0;
		});
		this.proc_raise = syscallWrap(this, "proc_raise", function(_sig) {
			return 52;
		});
		this.sched_yield = syscallWrap(this, "sched_yield", function() {
			return 0;
		});
		this.random_get = typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function" ? syscallWrap(this, "random_get", function(buf, buf_len) {
			buf = Number(buf);
			if (buf === 0) return 28;
			buf_len = Number(buf_len);
			const { HEAPU8, view } = getMemory(this, buf + buf_len);
			if (typeof SharedArrayBuffer === "function" && HEAPU8.buffer instanceof SharedArrayBuffer || Object.prototype.toString.call(HEAPU8.buffer) === "[object SharedArrayBuffer]") {
				for (let i = buf; i < buf + buf_len; ++i) view.setUint8(i, Math.floor(Math.random() * 256));
				return 0;
			}
			let pos;
			const stride = 65536;
			for (pos = 0; pos + stride < buf_len; pos += stride) crypto.getRandomValues(HEAPU8.subarray(buf + pos, buf + pos + stride));
			crypto.getRandomValues(HEAPU8.subarray(buf + pos, buf + buf_len));
			return 0;
		}) : syscallWrap(this, "random_get", function(buf, buf_len) {
			buf = Number(buf);
			if (buf === 0) return 28;
			buf_len = Number(buf_len);
			const { view } = getMemory(this, buf + buf_len);
			for (let i = buf; i < buf + buf_len; ++i) view.setUint8(i, Math.floor(Math.random() * 256));
			return 0;
		});
		this.sock_recv = syscallWrap(this, "sock_recv", function() {
			return 58;
		});
		this.sock_send = syscallWrap(this, "sock_send", function() {
			return 58;
		});
		this.sock_shutdown = syscallWrap(this, "sock_shutdown", function() {
			return 58;
		});
		this.sock_accept = syscallWrap(this, "sock_accept", function() {
			return 58;
		});
		_wasi.set(this, {
			fds,
			args,
			env
		});
		if (fs) _fs.set(this, fs);
		const _this = this;
		function defineImport(name, syncVersion, asyncVersion, parameterType, returnType) {
			if (asyncFs) {
				if (asyncify) _this[name] = asyncify.wrapImportFunction(syscallWrap(_this, name, asyncVersion));
				else _this[name] = wrapAsyncImport(syscallWrap(_this, name, asyncVersion), parameterType, returnType);
			} else _this[name] = syscallWrap(_this, name, syncVersion);
		}
		defineImport("fd_allocate", function fd_allocate(fd, offset, len) {
			const wasi = _wasi.get(this);
			const fs = getFs(this);
			const fileDescriptor = wasi.fds.get(fd, WasiRights.FD_ALLOCATE, BigInt(0));
			if (fs.fstatSync(fileDescriptor.fd, { bigint: true }).size < offset + len) fs.ftruncateSync(fileDescriptor.fd, Number(offset + len));
			return 0;
		}, async function fd_allocate(fd, offset, len) {
			const h = _wasi.get(this).fds.get(fd, WasiRights.FD_ALLOCATE, BigInt(0)).fd;
			if ((await h.stat({ bigint: true })).size < offset + len) await h.truncate(Number(offset + len));
			return 0;
		}, [
			"i32",
			"i64",
			"f64"
		], ["i32"]);
		defineImport("fd_close", function fd_close(fd) {
			const wasi = _wasi.get(this);
			const fileDescriptor = wasi.fds.get(fd, BigInt(0), BigInt(0));
			getFs(this).closeSync(fileDescriptor.fd);
			wasi.fds.remove(fd);
			return 0;
		}, async function fd_close(fd) {
			const wasi = _wasi.get(this);
			await wasi.fds.get(fd, BigInt(0), BigInt(0)).fd.close();
			wasi.fds.remove(fd);
			return 0;
		}, ["i32"], ["i32"]);
		defineImport("fd_datasync", function fd_datasync(fd) {
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_DATASYNC, BigInt(0));
			getFs(this).fdatasyncSync(fileDescriptor.fd);
			return 0;
		}, async function fd_datasync(fd) {
			await _wasi.get(this).fds.get(fd, WasiRights.FD_DATASYNC, BigInt(0)).fd.datasync();
			return 0;
		}, ["i32"], ["i32"]);
		defineImport("fd_filestat_get", function fd_filestat_get(fd, buf) {
			buf = Number(buf);
			if (buf === 0) return 28;
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_FILESTAT_GET, BigInt(0));
			const stat = getFs(this).fstatSync(fileDescriptor.fd, { bigint: true });
			const { view } = getMemory(this, buf + 64);
			toFileStat(view, buf, stat);
			return 0;
		}, async function fd_filestat_get(fd, buf) {
			buf = Number(buf);
			if (buf === 0) return 28;
			const stat = await _wasi.get(this).fds.get(fd, WasiRights.FD_FILESTAT_GET, BigInt(0)).fd.stat({ bigint: true });
			const { view } = getMemory(this, buf + 64);
			toFileStat(view, buf, stat);
			return 0;
		}, ["i32", "i32"], ["i32"]);
		defineImport("fd_filestat_set_size", function fd_filestat_set_size(fd, size) {
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_FILESTAT_SET_SIZE, BigInt(0));
			getFs(this).ftruncateSync(fileDescriptor.fd, Number(size));
			return 0;
		}, async function fd_filestat_set_size(fd, size) {
			await _wasi.get(this).fds.get(fd, WasiRights.FD_FILESTAT_SET_SIZE, BigInt(0)).fd.truncate(Number(size));
			return 0;
		}, ["i32", "i64"], ["i32"]);
		function fdFilestatGetTimes(fd, atim, mtim, flags) {
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_FILESTAT_SET_TIMES, BigInt(0));
			if ((flags & 2) === 2) atim = BigInt(Date.now()) * BigInt(1e6);
			if ((flags & 8) === 8) mtim = BigInt(Date.now()) * BigInt(1e6);
			return {
				fileDescriptor,
				atim,
				mtim
			};
		}
		defineImport("fd_filestat_set_times", function fd_filestat_set_times(fd, atim, mtim, flags) {
			if (validateFstFlagsOrReturn(flags)) return 28;
			const { fileDescriptor, atim: atimRes, mtim: mtimRes } = fdFilestatGetTimes.call(this, fd, atim, mtim, flags);
			getFs(this).futimesSync(fileDescriptor.fd, nanosecondsToSeconds(atimRes), nanosecondsToSeconds(mtimRes));
			return 0;
		}, async function fd_filestat_set_times(fd, atim, mtim, flags) {
			if (validateFstFlagsOrReturn(flags)) return 28;
			const { fileDescriptor, atim: atimRes, mtim: mtimRes } = fdFilestatGetTimes.call(this, fd, atim, mtim, flags);
			await fileDescriptor.fd.utimes(nanosecondsToSeconds(atimRes), nanosecondsToSeconds(mtimRes));
			return 0;
		}, [
			"i32",
			"i64",
			"i64",
			"i32"
		], ["i32"]);
		defineImport("fd_pread", function fd_pread(fd, iovs, iovslen, offset, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0 || offset > INT64_MAX) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_READ | WasiRights.FD_SEEK, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			let totalSize = 0;
			const ioVecs = Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				totalSize += bufLen;
				return HEAPU8.subarray(buf, buf + bufLen);
			});
			let nread = 0;
			const buffer = (() => {
				try {
					return new Uint8Array(new SharedArrayBuffer(totalSize));
				} catch (_) {
					return new Uint8Array(totalSize);
				}
			})();
			buffer._isBuffer = true;
			const bytesRead = getFs(this).readSync(fileDescriptor.fd, buffer, 0, buffer.length, Number(offset));
			nread = buffer ? copyMemory(ioVecs, buffer.subarray(0, bytesRead)) : 0;
			view.setUint32(size, nread, true);
			return 0;
		}, async function(fd, iovs, iovslen, offset, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0 || offset > INT64_MAX) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_READ | WasiRights.FD_SEEK, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			let totalSize = 0;
			const ioVecs = Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				totalSize += bufLen;
				return HEAPU8.subarray(buf, buf + bufLen);
			});
			let nread = 0;
			const buffer = new Uint8Array(totalSize);
			buffer._isBuffer = true;
			const { bytesRead } = await fileDescriptor.fd.read(buffer, 0, buffer.length, Number(offset));
			nread = buffer ? copyMemory(ioVecs, buffer.subarray(0, bytesRead)) : 0;
			view.setUint32(size, nread, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i64",
			"i32"
		], ["i32"]);
		defineImport("fd_pwrite", function fd_pwrite(fd, iovs, iovslen, offset, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0 || offset > INT64_MAX) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_WRITE | WasiRights.FD_SEEK, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			const buffer = concatBuffer(Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				return HEAPU8.subarray(buf, buf + bufLen);
			}));
			const nwritten = getFs(this).writeSync(fileDescriptor.fd, buffer, 0, buffer.length, Number(offset));
			view.setUint32(size, nwritten, true);
			return 0;
		}, async function fd_pwrite(fd, iovs, iovslen, offset, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0 || offset > INT64_MAX) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_WRITE | WasiRights.FD_SEEK, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			const buffer = concatBuffer(Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				return HEAPU8.subarray(buf, buf + bufLen);
			}));
			const { bytesWritten } = await fileDescriptor.fd.write(buffer, 0, buffer.length, Number(offset));
			view.setUint32(size, bytesWritten, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i64",
			"i32"
		], ["i32"]);
		defineImport("fd_read", function fd_read(fd, iovs, iovslen, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_READ, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			let totalSize = 0;
			const ioVecs = Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				totalSize += bufLen;
				return HEAPU8.subarray(buf, buf + bufLen);
			});
			let buffer;
			let nread = 0;
			if (fd === 0) {
				if (typeof window === "undefined" || typeof window.prompt !== "function") return 58;
				buffer = readStdin();
				nread = buffer ? copyMemory(ioVecs, buffer) : 0;
			} else {
				buffer = (() => {
					try {
						return new Uint8Array(new SharedArrayBuffer(totalSize));
					} catch (_) {
						return new Uint8Array(totalSize);
					}
				})();
				buffer._isBuffer = true;
				const bytesRead = getFs(this).readSync(fileDescriptor.fd, buffer, 0, buffer.length, Number(fileDescriptor.pos));
				nread = buffer ? copyMemory(ioVecs, buffer.subarray(0, bytesRead)) : 0;
				fileDescriptor.pos += BigInt(nread);
			}
			view.setUint32(size, nread, true);
			return 0;
		}, async function fd_read(fd, iovs, iovslen, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_READ, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			let totalSize = 0;
			const ioVecs = Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				totalSize += bufLen;
				return HEAPU8.subarray(buf, buf + bufLen);
			});
			let buffer;
			let nread = 0;
			if (fd === 0) {
				if (typeof window === "undefined" || typeof window.prompt !== "function") return 58;
				buffer = readStdin();
				nread = buffer ? copyMemory(ioVecs, buffer) : 0;
			} else {
				buffer = new Uint8Array(totalSize);
				buffer._isBuffer = true;
				const { bytesRead } = await fileDescriptor.fd.read(buffer, 0, buffer.length, Number(fileDescriptor.pos));
				nread = buffer ? copyMemory(ioVecs, buffer.subarray(0, bytesRead)) : 0;
				fileDescriptor.pos += BigInt(nread);
			}
			view.setUint32(size, nread, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("fd_readdir", function fd_readdir(fd, buf, buf_len, cookie, bufused) {
			buf = Number(buf);
			buf_len = Number(buf_len);
			bufused = Number(bufused);
			if (buf === 0 || bufused === 0) return 0;
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_READDIR, BigInt(0));
			const fs = getFs(this);
			const entries = fs.readdirSync(fileDescriptor.realPath, { withFileTypes: true });
			const { HEAPU8, view } = getMemory(this, Math.max(buf + buf_len, bufused + 4));
			let bufferUsed = 0;
			for (let i = Number(cookie); i < entries.length; i++) {
				const nameData = encoder.encode(entries[i].name);
				const entryInfo = fs.statSync(resolve(fileDescriptor.realPath, entries[i].name), { bigint: true });
				const entryData = new Uint8Array(24 + nameData.byteLength);
				const entryView = new DataView(entryData.buffer);
				entryView.setBigUint64(0, BigInt(i + 1), true);
				entryView.setBigUint64(8, BigInt(entryInfo.ino ? entryInfo.ino : 0), true);
				entryView.setUint32(16, nameData.byteLength, true);
				let type;
				if (entries[i].isFile()) type = 4;
				else if (entries[i].isDirectory()) type = 3;
				else if (entries[i].isSymbolicLink()) type = 7;
				else if (entries[i].isCharacterDevice()) type = 2;
				else if (entries[i].isBlockDevice()) type = 1;
				else if (entries[i].isSocket()) type = 6;
				else type = 0;
				entryView.setUint8(20, type);
				entryData.set(nameData, 24);
				const data = entryData.slice(0, Math.min(entryData.length, buf_len - bufferUsed));
				HEAPU8.set(data, buf + bufferUsed);
				bufferUsed += data.byteLength;
			}
			view.setUint32(bufused, bufferUsed, true);
			return 0;
		}, async function fd_readdir(fd, buf, buf_len, cookie, bufused) {
			buf = Number(buf);
			buf_len = Number(buf_len);
			bufused = Number(bufused);
			if (buf === 0 || bufused === 0) return 0;
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_READDIR, BigInt(0));
			const fs = getFs(this);
			const entries = await fs.promises.readdir(fileDescriptor.realPath, { withFileTypes: true });
			const { HEAPU8, view } = getMemory(this, Math.max(buf + buf_len, bufused + 4));
			let bufferUsed = 0;
			for (let i = Number(cookie); i < entries.length; i++) {
				const nameData = encoder.encode(entries[i].name);
				const entryInfo = await fs.promises.stat(resolve(fileDescriptor.realPath, entries[i].name), { bigint: true });
				const entryData = new Uint8Array(24 + nameData.byteLength);
				const entryView = new DataView(entryData.buffer);
				entryView.setBigUint64(0, BigInt(i + 1), true);
				entryView.setBigUint64(8, BigInt(entryInfo.ino ? entryInfo.ino : 0), true);
				entryView.setUint32(16, nameData.byteLength, true);
				let type;
				if (entries[i].isFile()) type = 4;
				else if (entries[i].isDirectory()) type = 3;
				else if (entries[i].isSymbolicLink()) type = 7;
				else if (entries[i].isCharacterDevice()) type = 2;
				else if (entries[i].isBlockDevice()) type = 1;
				else if (entries[i].isSocket()) type = 6;
				else type = 0;
				entryView.setUint8(20, type);
				entryData.set(nameData, 24);
				const data = entryData.slice(0, Math.min(entryData.length, buf_len - bufferUsed));
				HEAPU8.set(data, buf + bufferUsed);
				bufferUsed += data.byteLength;
			}
			view.setUint32(bufused, bufferUsed, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i64",
			"i32"
		], ["i32"]);
		defineImport("fd_renumber", function fd_renumber(from, to) {
			_wasi.get(this).fds.renumber(to, from);
			return 0;
		}, async function fd_renumber(from, to) {
			await _wasi.get(this).fds.renumber(to, from);
			return 0;
		}, ["i32", "i32"], ["i32"]);
		defineImport("fd_sync", function fd_sync(fd) {
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_SYNC, BigInt(0));
			getFs(this).fsyncSync(fileDescriptor.fd);
			return 0;
		}, async function fd_sync(fd) {
			await _wasi.get(this).fds.get(fd, WasiRights.FD_SYNC, BigInt(0)).fd.sync();
			return 0;
		}, ["i32"], ["i32"]);
		defineImport("fd_write", function fd_write(fd, iovs, iovslen, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_WRITE, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			const buffer = concatBuffer(Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				return HEAPU8.subarray(buf, buf + bufLen);
			}));
			let nwritten;
			if (fd === 1 || fd === 2) nwritten = fileDescriptor.write(buffer);
			else {
				nwritten = getFs(this).writeSync(fileDescriptor.fd, buffer, 0, buffer.length, Number(fileDescriptor.pos));
				fileDescriptor.pos += BigInt(nwritten);
			}
			view.setUint32(size, nwritten, true);
			return 0;
		}, async function fd_write(fd, iovs, iovslen, size) {
			iovs = Number(iovs);
			size = Number(size);
			if (iovs === 0 && iovslen || size === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(iovs + Number(iovslen) * 8, size + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.FD_WRITE, BigInt(0));
			if (!iovslen) {
				view.setUint32(size, 0, true);
				return 0;
			}
			const buffer = concatBuffer(Array.from({ length: Number(iovslen) }, (_, i) => {
				const offset = iovs + i * 8;
				const buf = view.getInt32(offset, true);
				const bufLen = view.getUint32(offset + 4, true);
				return HEAPU8.subarray(buf, buf + bufLen);
			}));
			let nwritten;
			if (fd === 1 || fd === 2) nwritten = fileDescriptor.write(buffer);
			else {
				nwritten = await (await fileDescriptor.fd.write(buffer, 0, buffer.length, Number(fileDescriptor.pos))).bytesWritten;
				fileDescriptor.pos += BigInt(nwritten);
			}
			view.setUint32(size, nwritten, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_create_directory", function path_create_directory(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_CREATE_DIRECTORY, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			getFs(this).mkdirSync(pathString);
			return 0;
		}, async function path_create_directory(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_CREATE_DIRECTORY, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			await getFs(this).promises.mkdir(pathString);
			return 0;
		}, [
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_filestat_get", function path_filestat_get(fd, flags, path, path_len, filestat) {
			path = Number(path);
			path_len = Number(path_len);
			filestat = Number(filestat);
			if (path === 0 || filestat === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(path + path_len, filestat + 64));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_FILESTAT_GET, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			const fs = getFs(this);
			pathString = resolve(fileDescriptor.realPath, pathString);
			let stat;
			if ((flags & 1) === 1) stat = fs.statSync(pathString, { bigint: true });
			else stat = fs.lstatSync(pathString, { bigint: true });
			toFileStat(view, filestat, stat);
			return 0;
		}, async function path_filestat_get(fd, flags, path, path_len, filestat) {
			path = Number(path);
			path_len = Number(path_len);
			filestat = Number(filestat);
			if (path === 0 || filestat === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(path + path_len, filestat + 64));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_FILESTAT_GET, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			const fs = getFs(this);
			pathString = resolve(fileDescriptor.realPath, pathString);
			let stat;
			if ((flags & 1) === 1) stat = await fs.promises.stat(pathString, { bigint: true });
			else stat = await fs.promises.lstat(pathString, { bigint: true });
			toFileStat(view, filestat, stat);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_filestat_set_times", function path_filestat_set_times(fd, flags, path, path_len, atim, mtim, fst_flags) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_FILESTAT_SET_TIMES, BigInt(0));
			if (validateFstFlagsOrReturn(fst_flags)) return 28;
			const fs = getFs(this);
			const resolvedPath = resolvePathSync(fs, fileDescriptor, decoder.decode(unsharedSlice(HEAPU8, path, path + path_len)), flags);
			if ((fst_flags & 2) === 2) atim = BigInt(Date.now()) * BigInt(1e6);
			if ((fst_flags & 8) === 8) mtim = BigInt(Date.now()) * BigInt(1e6);
			fs.utimesSync(resolvedPath, nanosecondsToSeconds(atim), nanosecondsToSeconds(mtim));
			return 0;
		}, async function path_filestat_set_times(fd, flags, path, path_len, atim, mtim, fst_flags) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_FILESTAT_SET_TIMES, BigInt(0));
			if (validateFstFlagsOrReturn(fst_flags)) return 28;
			const fs = getFs(this);
			const resolvedPath = await resolvePathAsync(fs, fileDescriptor, decoder.decode(unsharedSlice(HEAPU8, path, path + path_len)), flags);
			if ((fst_flags & 2) === 2) atim = BigInt(Date.now()) * BigInt(1e6);
			if ((fst_flags & 8) === 8) mtim = BigInt(Date.now()) * BigInt(1e6);
			await fs.promises.utimes(resolvedPath, nanosecondsToSeconds(atim), nanosecondsToSeconds(mtim));
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i64",
			"i64",
			"i32"
		], ["i32"]);
		defineImport("path_link", function path_link(old_fd, old_flags, old_path, old_path_len, new_fd, new_path, new_path_len) {
			old_path = Number(old_path);
			old_path_len = Number(old_path_len);
			new_path = Number(new_path);
			new_path_len = Number(new_path_len);
			if (old_path === 0 || new_path === 0) return 28;
			const wasi = _wasi.get(this);
			let oldWrap;
			let newWrap;
			if (old_fd === new_fd) oldWrap = newWrap = wasi.fds.get(old_fd, WasiRights.PATH_LINK_SOURCE | WasiRights.PATH_LINK_TARGET, BigInt(0));
			else {
				oldWrap = wasi.fds.get(old_fd, WasiRights.PATH_LINK_SOURCE, BigInt(0));
				newWrap = wasi.fds.get(new_fd, WasiRights.PATH_LINK_TARGET, BigInt(0));
			}
			const { HEAPU8 } = getMemory(this, Math.max(old_path + old_path_len, new_path + new_path_len));
			const fs = getFs(this);
			const resolvedOldPath = resolvePathSync(fs, oldWrap, decoder.decode(unsharedSlice(HEAPU8, old_path, old_path + old_path_len)), old_flags);
			const resolvedNewPath = resolve(newWrap.realPath, decoder.decode(unsharedSlice(HEAPU8, new_path, new_path + new_path_len)));
			fs.linkSync(resolvedOldPath, resolvedNewPath);
			return 0;
		}, async function path_link(old_fd, old_flags, old_path, old_path_len, new_fd, new_path, new_path_len) {
			old_path = Number(old_path);
			old_path_len = Number(old_path_len);
			new_path = Number(new_path);
			new_path_len = Number(new_path_len);
			if (old_path === 0 || new_path === 0) return 28;
			const wasi = _wasi.get(this);
			let oldWrap;
			let newWrap;
			if (old_fd === new_fd) oldWrap = newWrap = wasi.fds.get(old_fd, WasiRights.PATH_LINK_SOURCE | WasiRights.PATH_LINK_TARGET, BigInt(0));
			else {
				oldWrap = wasi.fds.get(old_fd, WasiRights.PATH_LINK_SOURCE, BigInt(0));
				newWrap = wasi.fds.get(new_fd, WasiRights.PATH_LINK_TARGET, BigInt(0));
			}
			const { HEAPU8 } = getMemory(this, Math.max(old_path + old_path_len, new_path + new_path_len));
			const fs = getFs(this);
			const resolvedOldPath = await resolvePathAsync(fs, oldWrap, decoder.decode(unsharedSlice(HEAPU8, old_path, old_path + old_path_len)), old_flags);
			const resolvedNewPath = resolve(newWrap.realPath, decoder.decode(unsharedSlice(HEAPU8, new_path, new_path + new_path_len)));
			await fs.promises.link(resolvedOldPath, resolvedNewPath);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		function pathOpen(o_flags, fs_rights_base, fs_rights_inheriting, fs_flags) {
			const read = (fs_rights_base & (WasiRights.FD_READ | WasiRights.FD_READDIR)) !== BigInt(0);
			const write = (fs_rights_base & (WasiRights.FD_DATASYNC | WasiRights.FD_WRITE | WasiRights.FD_ALLOCATE | WasiRights.FD_FILESTAT_SET_SIZE)) !== BigInt(0);
			let flags = write ? read ? 2 : 1 : 0;
			let needed_base = WasiRights.PATH_OPEN;
			let needed_inheriting = fs_rights_base | fs_rights_inheriting;
			if ((o_flags & 1) !== 0) {
				flags |= 64;
				needed_base |= WasiRights.PATH_CREATE_FILE;
			}
			if ((o_flags & 2) !== 0) flags |= 65536;
			if ((o_flags & 4) !== 0) flags |= 128;
			if ((o_flags & 8) !== 0) {
				flags |= 512;
				needed_base |= WasiRights.PATH_FILESTAT_SET_SIZE;
			}
			if ((fs_flags & 1) !== 0) flags |= 1024;
			if ((fs_flags & 2) !== 0) needed_inheriting |= WasiRights.FD_DATASYNC;
			if ((fs_flags & 4) !== 0) flags |= 2048;
			if ((fs_flags & 8) !== 0) {
				flags |= 1052672;
				needed_inheriting |= WasiRights.FD_SYNC;
			}
			if ((fs_flags & 16) !== 0) {
				flags |= 1052672;
				needed_inheriting |= WasiRights.FD_SYNC;
			}
			if (write && (flags & 1536) === 0) needed_inheriting |= WasiRights.FD_SEEK;
			return {
				flags,
				needed_base,
				needed_inheriting
			};
		}
		defineImport("path_open", function path_open(dirfd, dirflags, path, path_len, o_flags, fs_rights_base, fs_rights_inheriting, fs_flags, fd) {
			path = Number(path);
			fd = Number(fd);
			if (path === 0 || fd === 0) return 28;
			path_len = Number(path_len);
			fs_rights_base = BigInt(fs_rights_base);
			fs_rights_inheriting = BigInt(fs_rights_inheriting);
			const { flags: flagsRes, needed_base: neededBase, needed_inheriting: neededInheriting } = pathOpen(o_flags, fs_rights_base, fs_rights_inheriting, fs_flags);
			const wasi = _wasi.get(this);
			const fileDescriptor = wasi.fds.get(dirfd, neededBase, neededInheriting);
			const memory = getMemory(this, Math.max(path + path_len, fd + 4));
			const HEAPU8 = memory.HEAPU8;
			const pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			const fs = getFs(this);
			const resolved_path = resolvePathSync(fs, fileDescriptor, pathString, dirflags);
			const r = fs.openSync(resolved_path, _isWin32Flags ? _toWinOpenFlags(flagsRes) : flagsRes, 438);
			const filetype = wasi.fds.getFileTypeByFd(r);
			if (filetype !== 3 && ((o_flags & 2) !== 0 || resolved_path.endsWith("/"))) return 54;
			const { base: max_base, inheriting: max_inheriting } = getRights(wasi.fds.stdio, r, flagsRes, filetype);
			const wrap = wasi.fds.insert(r, resolved_path, resolved_path, filetype, fs_rights_base & max_base, fs_rights_inheriting & max_inheriting, 0);
			const stat = fs.fstatSync(r, { bigint: true });
			if (stat.isFile()) {
				wrap.size = stat.size;
				if ((flagsRes & 1024) !== 0) wrap.pos = stat.size;
			}
			memory.view.setInt32(fd, wrap.id, true);
			return 0;
		}, async function path_open(dirfd, dirflags, path, path_len, o_flags, fs_rights_base, fs_rights_inheriting, fs_flags, fd) {
			path = Number(path);
			fd = Number(fd);
			if (path === 0 || fd === 0) return 28;
			path_len = Number(path_len);
			fs_rights_base = BigInt(fs_rights_base);
			fs_rights_inheriting = BigInt(fs_rights_inheriting);
			const { flags: flagsRes, needed_base: neededBase, needed_inheriting: neededInheriting } = pathOpen(o_flags, fs_rights_base, fs_rights_inheriting, fs_flags);
			const wasi = _wasi.get(this);
			const fileDescriptor = wasi.fds.get(dirfd, neededBase, neededInheriting);
			const memory = getMemory(this, Math.max(path + path_len, fd + 4));
			const HEAPU8 = memory.HEAPU8;
			const pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			const fs = getFs(this);
			const resolved_path = await resolvePathAsync(fs, fileDescriptor, pathString, dirflags);
			const r = await fs.promises.open(resolved_path, _isWin32Flags ? _toWinOpenFlags(flagsRes) : flagsRes, 438);
			const filetype = await wasi.fds.getFileTypeByFd(r);
			if ((o_flags & 2) !== 0 && filetype !== 3) return 54;
			const { base: max_base, inheriting: max_inheriting } = getRights(wasi.fds.stdio, r.fd, flagsRes, filetype);
			const wrap = wasi.fds.insert(r, resolved_path, resolved_path, filetype, fs_rights_base & max_base, fs_rights_inheriting & max_inheriting, 0);
			const stat = await r.stat({ bigint: true });
			if (stat.isFile()) {
				wrap.size = stat.size;
				if ((flagsRes & 1024) !== 0) wrap.pos = stat.size;
			}
			memory.view.setInt32(fd, wrap.id, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i32",
			"i64",
			"i64",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_readlink", function path_readlink(fd, path, path_len, buf, buf_len, bufused) {
			path = Number(path);
			path_len = Number(path_len);
			buf = Number(buf);
			buf_len = Number(buf_len);
			bufused = Number(bufused);
			if (path === 0 || buf === 0 || bufused === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(path + path_len, buf + buf_len, bufused + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_READLINK, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			const link = getFs(this).readlinkSync(pathString);
			const linkData = encoder.encode(link);
			const len = Math.min(linkData.length, buf_len);
			if (len >= buf_len) return 42;
			HEAPU8.set(linkData.subarray(0, len), buf);
			HEAPU8[buf + len] = 0;
			view.setUint32(bufused, len, true);
			return 0;
		}, async function path_readlink(fd, path, path_len, buf, buf_len, bufused) {
			path = Number(path);
			path_len = Number(path_len);
			buf = Number(buf);
			buf_len = Number(buf_len);
			bufused = Number(bufused);
			if (path === 0 || buf === 0 || bufused === 0) return 28;
			const { HEAPU8, view } = getMemory(this, Math.max(path + path_len, buf + buf_len, bufused + 4));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_READLINK, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			const link = await getFs(this).promises.readlink(pathString);
			const linkData = encoder.encode(link);
			const len = Math.min(linkData.length, buf_len);
			if (len >= buf_len) return 42;
			HEAPU8.set(linkData.subarray(0, len), buf);
			HEAPU8[buf + len] = 0;
			view.setUint32(bufused, len, true);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_remove_directory", function path_remove_directory(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_REMOVE_DIRECTORY, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			getFs(this).rmdirSync(pathString);
			return 0;
		}, async function path_remove_directory(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_REMOVE_DIRECTORY, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			await getFs(this).promises.rmdir(pathString);
			return 0;
		}, [
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_rename", function path_rename(old_fd, old_path, old_path_len, new_fd, new_path, new_path_len) {
			old_path = Number(old_path);
			old_path_len = Number(old_path_len);
			new_path = Number(new_path);
			new_path_len = Number(new_path_len);
			if (old_path === 0 || new_path === 0) return 28;
			const wasi = _wasi.get(this);
			let oldWrap;
			let newWrap;
			if (old_fd === new_fd) oldWrap = newWrap = wasi.fds.get(old_fd, WasiRights.PATH_RENAME_SOURCE | WasiRights.PATH_RENAME_TARGET, BigInt(0));
			else {
				oldWrap = wasi.fds.get(old_fd, WasiRights.PATH_RENAME_SOURCE, BigInt(0));
				newWrap = wasi.fds.get(new_fd, WasiRights.PATH_RENAME_TARGET, BigInt(0));
			}
			const { HEAPU8 } = getMemory(this, Math.max(old_path + old_path_len, new_path + new_path_len));
			const resolvedOldPath = resolve(oldWrap.realPath, decoder.decode(unsharedSlice(HEAPU8, old_path, old_path + old_path_len)));
			const resolvedNewPath = resolve(newWrap.realPath, decoder.decode(unsharedSlice(HEAPU8, new_path, new_path + new_path_len)));
			getFs(this).renameSync(resolvedOldPath, resolvedNewPath);
			return 0;
		}, async function path_rename(old_fd, old_path, old_path_len, new_fd, new_path, new_path_len) {
			old_path = Number(old_path);
			old_path_len = Number(old_path_len);
			new_path = Number(new_path);
			new_path_len = Number(new_path_len);
			if (old_path === 0 || new_path === 0) return 28;
			const wasi = _wasi.get(this);
			let oldWrap;
			let newWrap;
			if (old_fd === new_fd) oldWrap = newWrap = wasi.fds.get(old_fd, WasiRights.PATH_RENAME_SOURCE | WasiRights.PATH_RENAME_TARGET, BigInt(0));
			else {
				oldWrap = wasi.fds.get(old_fd, WasiRights.PATH_RENAME_SOURCE, BigInt(0));
				newWrap = wasi.fds.get(new_fd, WasiRights.PATH_RENAME_TARGET, BigInt(0));
			}
			const { HEAPU8 } = getMemory(this, Math.max(old_path + old_path_len, new_path + new_path_len));
			const resolvedOldPath = resolve(oldWrap.realPath, decoder.decode(unsharedSlice(HEAPU8, old_path, old_path + old_path_len)));
			const resolvedNewPath = resolve(newWrap.realPath, decoder.decode(unsharedSlice(HEAPU8, new_path, new_path + new_path_len)));
			await getFs(this).promises.rename(resolvedOldPath, resolvedNewPath);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_symlink", function path_symlink(old_path, old_path_len, fd, new_path, new_path_len) {
			old_path = Number(old_path);
			old_path_len = Number(old_path_len);
			new_path = Number(new_path);
			new_path_len = Number(new_path_len);
			if (old_path === 0 || new_path === 0) return 28;
			const { HEAPU8 } = getMemory(this, Math.max(old_path + old_path_len, new_path + new_path_len));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_SYMLINK, BigInt(0));
			const oldPath = decoder.decode(unsharedSlice(HEAPU8, old_path, old_path + old_path_len));
			if (oldPath.length > 0 && oldPath[0] === "/") return 63;
			let newPath = decoder.decode(unsharedSlice(HEAPU8, new_path, new_path + new_path_len));
			newPath = resolve(fileDescriptor.realPath, newPath);
			getFs(this).symlinkSync(oldPath, newPath);
			return 0;
		}, async function path_symlink(old_path, old_path_len, fd, new_path, new_path_len) {
			old_path = Number(old_path);
			old_path_len = Number(old_path_len);
			new_path = Number(new_path);
			new_path_len = Number(new_path_len);
			if (old_path === 0 || new_path === 0) return 28;
			const { HEAPU8 } = getMemory(this, Math.max(old_path + old_path_len, new_path + new_path_len));
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_SYMLINK, BigInt(0));
			const oldPath = decoder.decode(unsharedSlice(HEAPU8, old_path, old_path + old_path_len));
			let newPath = decoder.decode(unsharedSlice(HEAPU8, new_path, new_path + new_path_len));
			newPath = resolve(fileDescriptor.realPath, newPath);
			await getFs(this).promises.symlink(oldPath, newPath);
			return 0;
		}, [
			"i32",
			"i32",
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		defineImport("path_unlink_file", function path_unlink_file(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_UNLINK_FILE, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			getFs(this).unlinkSync(pathString);
			return 0;
		}, async function path_unlink_file(fd, path, path_len) {
			path = Number(path);
			path_len = Number(path_len);
			if (path === 0) return 28;
			const { HEAPU8 } = getMemory(this, path + path_len);
			const fileDescriptor = _wasi.get(this).fds.get(fd, WasiRights.PATH_UNLINK_FILE, BigInt(0));
			let pathString = decoder.decode(unsharedSlice(HEAPU8, path, path + path_len));
			pathString = resolve(fileDescriptor.realPath, pathString);
			await getFs(this).promises.unlink(pathString);
			return 0;
		}, [
			"i32",
			"i32",
			"i32"
		], ["i32"]);
		this._setMemory = function setMemory(m) {
			if (!(m instanceof _WebAssembly.Memory)) throw new TypeError("\"instance.exports.memory\" property must be a WebAssembly.Memory");
			_memory.set(_this, extendMemory(m));
		};
	}
	static createSync(args, env, preopens, stdio, fs, print, printErr) {
		const fds = new SyncTable({
			size: 3,
			in: stdio[0],
			out: stdio[1],
			err: stdio[2],
			fs,
			print,
			printErr
		});
		const _this = new WASI$1(args, env, fds, false, fs);
		if (preopens.length > 0) for (let i = 0; i < preopens.length; ++i) {
			const realPath = fs.realpathSync(preopens[i].realPath, "utf8");
			const fd = fs.openSync(realPath, "r", 438);
			fds.insertPreopen(fd, preopens[i].mappedPath, realPath);
		}
		return _this;
	}
	static async createAsync(args, env, preopens, stdio, fs, print, printErr, asyncify) {
		const fds = new AsyncTable({
			size: 3,
			in: stdio[0],
			out: stdio[1],
			err: stdio[2],
			print,
			printErr
		});
		const _this = new WASI$1(args, env, fds, true, fs, asyncify);
		if (preopens.length > 0) for (let i = 0; i < preopens.length; ++i) {
			const entry = preopens[i];
			const realPath = await fs.promises.realpath(entry.realPath);
			const fd = await fs.promises.open(realPath, "r", 438);
			await fds.insertPreopen(fd, entry.mappedPath, realPath);
		}
		return _this;
	}
};
const kEmptyObject = /*#__PURE__*/ Object.freeze(/*#__PURE__*/ Object.create(null));
const kExitCode = Symbol("kExitCode");
const kSetMemory = Symbol("kSetMemory");
const kStarted = Symbol("kStarted");
const kInstance = Symbol("kInstance");
const kBindingName = Symbol("kBindingName");
function validateOptions(options) {
	var _a;
	validateObject(options, "options");
	let _WASI;
	if (options.version !== void 0) {
		validateString(options.version, "options.version");
		switch (options.version) {
			case "unstable":
				_WASI = WASI$1;
				this[kBindingName] = "wasi_unstable";
				break;
			case "preview1":
				_WASI = WASI$1;
				this[kBindingName] = "wasi_snapshot_preview1";
				break;
			default: throw new TypeError(`unsupported WASI version "${options.version}"`);
		}
	} else {
		_WASI = WASI$1;
		this[kBindingName] = "wasi_snapshot_preview1";
	}
	if (options.args !== void 0) validateArray(options.args, "options.args");
	const args = ((_a = options.args) !== null && _a !== void 0 ? _a : []).map(String);
	const env = [];
	if (options.env !== void 0) {
		validateObject(options.env, "options.env");
		Object.entries(options.env).forEach(({ 0: key, 1: value }) => {
			if (value !== void 0) env.push(`${key}=${value}`);
		});
	}
	const preopens = [];
	if (options.preopens !== void 0) {
		validateObject(options.preopens, "options.preopens");
		Object.entries(options.preopens).forEach(({ 0: key, 1: value }) => preopens.push({
			mappedPath: String(key),
			realPath: String(value)
		}));
	}
	if (preopens.length > 0) {
		if (options.fs === void 0) throw new Error("filesystem is disabled, can not preopen directory");
		try {
			validateObject(options.fs, "options.fs");
		} catch (_) {
			throw new TypeError("Node.js fs like implementation is not provided");
		}
	}
	if (options.print !== void 0) validateFunction(options.print, "options.print");
	if (options.printErr !== void 0) validateFunction(options.printErr, "options.printErr");
	if (options.returnOnExit !== void 0) validateBoolean(options.returnOnExit, "options.returnOnExit");
	return {
		args,
		env,
		preopens,
		stdio: [
			0,
			1,
			2
		],
		_WASI
	};
}
function initWASI(setMemory, wrap) {
	this[kSetMemory] = setMemory;
	this.wasiImport = wrap;
	this[kStarted] = false;
	this[kExitCode] = 0;
	this[kInstance] = void 0;
}
/** @public */
var WASI = class {
	constructor(options = kEmptyObject) {
		const { args, env, preopens, stdio, _WASI } = validateOptions.call(this, options);
		const wrap = _WASI.createSync(args, env, preopens, stdio, options.fs, options.print, options.printErr);
		const setMemory = wrap._setMemory;
		delete wrap._setMemory;
		initWASI.call(this, setMemory, wrap);
		if (options.returnOnExit) wrap.proc_exit = wasiReturnOnProcExit.bind(this);
	}
	finalizeBindings(instance, _a) {
		var _b;
		var { memory = (_b = instance === null || instance === void 0 ? void 0 : instance.exports) === null || _b === void 0 ? void 0 : _b.memory } = _a === void 0 ? {} : _a;
		if (this[kStarted]) throw new Error("WASI instance has already started");
		validateObject(instance, "instance");
		validateObject(instance.exports, "instance.exports");
		this[kSetMemory](memory);
		this[kInstance] = instance;
		this[kStarted] = true;
	}
	start(instance) {
		this.finalizeBindings(instance);
		const { _start, _initialize } = this[kInstance].exports;
		validateFunction(_start, "instance.exports._start");
		validateUndefined(_initialize, "instance.exports._initialize");
		let ret;
		try {
			ret = _start();
		} catch (err) {
			if (err !== kExitCode) throw err;
		}
		if (ret instanceof Promise) return ret.then(() => this[kExitCode], (err) => {
			if (err !== kExitCode) throw err;
			return this[kExitCode];
		});
		return this[kExitCode];
	}
	initialize(instance) {
		this.finalizeBindings(instance);
		const { _start, _initialize } = this[kInstance].exports;
		validateUndefined(_start, "instance.exports._start");
		if (_initialize !== void 0) {
			validateFunction(_initialize, "instance.exports._initialize");
			return _initialize();
		}
	}
	getImportObject() {
		return { [this[kBindingName]]: this.wasiImport };
	}
};
function wasiReturnOnProcExit(rval) {
	this[kExitCode] = rval;
	throw kExitCode;
}
// ../../../node_modules/.store/@napi-rs-wasm-runtime-virtual-901e1da597/package/runtime.js
const { instantiateNapiModuleSync, instantiateNapiModule, MessageHandler } = emnapi_core_exports;
const { createContext, getDefaultContext } = emnapi_exports;
// chessdown-node-wasm.wasip1-deferred.js
const WASM_MEMORY = Object.freeze({
	initialPages: 1024,
	maximumPages: 65536,
	pageBytes: 65536,
	initialBytes: 67108864,
	maximumBytes: 4294967296
});
let __createdInstances = 0;
let __liveInstances = 0;
const __arrayBufferByteLengthGetter = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength").get;
const __memoryBufferGetter = Object.getOwnPropertyDescriptor(WebAssembly.Memory.prototype, "buffer").get;
const __claimedMemories = /* @__PURE__ */ new WeakSet();
function __resolveInstanceMemory(__options) {
	const __provided = __options == null ? void 0 : __options.memory;
	if (__provided === void 0 || __provided === null) {
		const __allocated = new WebAssembly.Memory({
			initial: __options != null && __options.initialMemoryPages !== void 0 ? __options.initialMemoryPages : WASM_MEMORY.initialPages,
			maximum: __options != null && __options.maximumMemoryPages !== void 0 ? __options.maximumMemoryPages : WASM_MEMORY.maximumPages
		});
		__claimedMemories.add(__allocated);
		return __allocated;
	}
	if (__options.initialMemoryPages !== void 0 || __options.maximumMemoryPages !== void 0) throw new TypeError("Pass either memory or initialMemoryPages/maximumMemoryPages, not both");
	let __buffer;
	try {
		__buffer = Reflect.apply(__memoryBufferGetter, __provided, []);
	} catch {
		throw new TypeError("memory must be an unshared WebAssembly.Memory");
	}
	try {
		Reflect.apply(__arrayBufferByteLengthGetter, __buffer, []);
	} catch {
		throw new TypeError("The deferred loader requires an unshared WebAssembly.Memory");
	}
	if (!(__provided instanceof WebAssembly.Memory)) throw new TypeError("memory must be a WebAssembly.Memory created in the same realm as this loader");
	if (__claimedMemories.has(__provided)) throw new TypeError("This WebAssembly.Memory has already been used for a deferred initialization attempt and cannot be reused, including after a failed initialization or a disposal");
	__claimedMemories.add(__provided);
	return __provided;
}
const __napiBindingTarget = "wasm32-wasip1";
function __napiStampBindingTarget(exportsObject, target) {
	if (Object.prototype.hasOwnProperty.call(exportsObject, "__napiBindingTarget")) {
		if (exportsObject.__napiBindingTarget === target) return target;
		const error = /* @__PURE__ */ new Error("`__napiBindingTarget` is reserved by the generated binding loader, but the loaded binding already exports it. Rename the export, e.g. #[napi(js_name = \"...\")].");
		error.code = "ERR_NAPI_BINDING_TARGET_CONFLICT";
		throw error;
	}
	if (!Object.isExtensible(exportsObject)) return target;
	try {
		Object.defineProperty(exportsObject, "__napiBindingTarget", {
			configurable: true,
			enumerable: true,
			value: target,
			writable: true
		});
	} catch {}
	return target;
}
/**
* Deferred, workerd-safe instantiation: no top-level I/O, no compile-from-bytes.
* Accepts ONLY a precompiled WebAssembly.Module, or a Promise resolving to one
* (e.g. `import mod from './chessdown-node-wasm.wasm32-wasip1.wasm'` under a CompiledWasm
* module rule / wrangler module import). Byte buffers, URLs and Response
* objects are rejected: they require dynamic Wasm compilation, which
* Cloudflare Workers disallows.
*/
async function __resolveModule(__wasmInput) {
	const __module = await __wasmInput;
	try {
		WebAssembly.Module.imports(__module);
	} catch {
		throw new TypeError("instantiate() and createInstance() expect a precompiled WebAssembly.Module (or a Promise resolving to one), e.g. import mod from './chessdown-node-wasm.wasm32-wasip1.wasm' under a CompiledWasm module rule / wrangler module import. Byte buffers, URLs and Response objects require dynamic Wasm compilation, which Cloudflare Workers disallows.");
	}
	return __module;
}
let __normalizedModules;
function __rememberNormalizedModule(__module, __normalizedModule) {
	if (!__normalizedModules) __normalizedModules = /* @__PURE__ */ new WeakMap();
	__normalizedModules.set(__module, __normalizedModule);
	return __normalizedModule;
}
async function __normalizeModuleForEmnapi(__module) {
	if (__module instanceof WebAssembly.Module) return __module;
	if (__normalizedModules) {
		const __normalizedModule = __normalizedModules.get(__module);
		if (__normalizedModule) return __normalizedModule;
	}
	if (typeof structuredClone === "function") try {
		const __normalizedModule = structuredClone(__module);
		if (__normalizedModule instanceof WebAssembly.Module) return __rememberNormalizedModule(__module, __normalizedModule);
	} catch {}
	if (typeof MessageChannel === "function") {
		let __channel;
		try {
			__channel = new MessageChannel();
			const __normalizedModule = await new Promise((resolve, reject) => {
				__channel.port1.onmessage = (event) => resolve(event.data);
				__channel.port1.onmessageerror = () => reject(/* @__PURE__ */ new TypeError("Failed to clone WebAssembly.Module"));
				try {
					__channel.port2.postMessage(__module);
				} catch (error) {
					reject(error);
				}
			});
			if (__normalizedModule instanceof WebAssembly.Module) return __rememberNormalizedModule(__module, __normalizedModule);
		} catch {} finally {
			try {
				__channel?.port1.close();
			} catch {}
			try {
				__channel?.port2.close();
			} catch {}
		}
	}
	try {
		Object.setPrototypeOf(__module, WebAssembly.Module.prototype);
	} catch {}
	if (__module instanceof WebAssembly.Module) return __module;
	throw new TypeError("This host cannot normalize a cross-realm WebAssembly.Module; provide structuredClone or MessageChannel support.");
}
function __wrapEmnapiContextDestroyForSettlement(context, prepareEnvCleanup, isPreparingEnvCleanup) {
	let destroy;
	try {
		destroy = context.destroy;
	} catch {
		return context;
	}
	if (typeof destroy !== "function") return context;
	try {
		Object.defineProperty(context, "destroy", {
			configurable: true,
			enumerable: false,
			writable: true,
			value: function() {
				if (isPreparingEnvCleanup?.()) return;
				prepareEnvCleanup?.();
				return Reflect.apply(destroy, this, arguments);
			}
		});
	} catch {}
	return context;
}
function __supportsContextAutoDestroyOption(__context) {
	if (!__context) return false;
	if (typeof __context.abort === "function") return true;
	if (typeof __context._removeBeforeExitListener === "function") return true;
	try {
		const __v = typeof __context.getRuntimeVersions === "function" ? __context.getRuntimeVersions()?.version : void 0;
		if (typeof __v === "string") {
			const __m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(__v);
			if (__m) {
				const __major = Number(__m[1]);
				const __minor = Number(__m[2]);
				const __patch = Number(__m[3]);
				const __pre = __m[4];
				if (__major > 2) return true;
				if (__major === 2) {
					if (__minor > 0 || __patch > 0 || __pre === void 0) return true;
					const __beta = /^beta\.(\d+)$/.exec(__pre);
					if (__beta) return Number(__beta[1]) >= 4;
					return /^rc(?:\.|$)/.test(__pre);
				}
			}
		}
	} catch {}
	return false;
}
function __captureEmnapiAutoDestroyListener(__process) {
	if (!__process || typeof __process.prependListener !== "function" || typeof __process.removeListener !== "function") return;
	let __autoDestroyListener;
	const __captureListener = (__event, __listener) => {
		if (__event === "beforeExit" && __autoDestroyListener === void 0) __autoDestroyListener = __listener;
	};
	try {
		__process.prependListener("newListener", __captureListener);
	} catch {
		return;
	}
	return (__shouldRemove) => {
		try {
			__process.removeListener("newListener", __captureListener);
		} catch {}
		if (__shouldRemove && __autoDestroyListener !== void 0) try {
			__process.removeListener("beforeExit", __autoDestroyListener);
		} catch {}
	};
}
function __attachCleanupError(__error, __cleanupError) {
	try {
		if (__error && (typeof __error === "object" || typeof __error === "function") && __error.cause === void 0) __error.cause = __cleanupError;
	} catch {}
}
const __scheduleMacrotask = (function() {
	if (typeof setImmediate === "function") return function(__callback) {
		setImmediate(__callback);
	};
	const __MessageChannel = globalThis.MessageChannel;
	if (typeof __MessageChannel === "function") return function(__callback) {
		const __channel = new __MessageChannel();
		__channel.port1.onmessage = function() {
			__channel.port1.onmessage = null;
			try {
				__channel.port1.close();
			} catch {}
			try {
				__channel.port2.close();
			} catch {}
			__callback();
		};
		__channel.port2.postMessage(null);
	};
	return function(__callback) {
		setTimeout(__callback, 0);
	};
})();
const __WASM_ENV_CLEANUP_DRAIN_TURNS = 128;
const __WASM_ENV_CLEANUP_BLIND_DRAIN_TURNS = 4;
/**
* `napi_prepare_wasm_env_cleanup` only *queues* the promise settlements of the
* tasks it cancelled: `napi_call_threadsafe_function` appends to the
* threadsafe-function queue, and @emnapi/core dispatches that queue from a
* macrotask — two coalescing turns later, even for a call made on this very
* thread. `Context.destroy()` then runs the threadsafe function's cleanup hook,
* which drains the queue with a null env and *discards* whatever is still in it.
*
* So destroying without yielding first strands exactly the promises the barrier
* exists to settle. Yield real event-loop turns until the addon reports the
* queue empty; microtask checkpoints cannot help, no number of them lets a
* macrotask run.
*
* Returns nothing when there is nothing to wait for, which keeps disposal
* synchronous in the common case.
*/
function __drainWasmEnvCleanup(__instance) {
	const __pending = __instance?.exports.napi_wasm_env_cleanup_pending;
	const __observable = typeof __pending === "function";
	if (__observable) {
		let __queued;
		try {
			__queued = __pending();
		} catch {
			return;
		}
		if (!__queued) return;
	}
	const __limit = __observable ? __WASM_ENV_CLEANUP_DRAIN_TURNS : __WASM_ENV_CLEANUP_BLIND_DRAIN_TURNS;
	return (async () => {
		let __queued = 0;
		for (let __turn = 0; __turn < __limit; __turn++) {
			await new Promise((resolve) => {
				__scheduleMacrotask(resolve);
			});
			if (!__observable) continue;
			try {
				__queued = __pending();
			} catch {
				return;
			}
			if (!__queued) return;
		}
		if (!__observable) return;
		const __drainError = /* @__PURE__ */ new Error("the wasm environment still reports " + __queued + " queued settlement(s) after " + __limit + " event-loop turns; the context was not destroyed - retry dispose() to wait for the queue again");
		__drainError.code = "ERR_NAPI_WASI_CLEANUP_PENDING";
		throw __drainError;
	})();
}
function __scheduleTimer(__callback, __delay) {
	const __setTimer = globalThis.setTimeout;
	if (typeof __setTimer !== "function") {
		__scheduleMacrotask(__callback);
		return;
	}
	try {
		__setTimer(__callback, __delay);
	} catch {
		__scheduleMacrotask(__callback);
	}
}
const __WASM_RUNTIME_WORK_POLL_INTERVAL_MS = 1;
const __WASM_RUNTIME_WORK_POLL_TRUSTED_ARRIVALS = 2;
const __WASM_RUNTIME_WORK_POLL_STALL_MS = 50;
const __WASM_RUNTIME_WORK_POLL_BACKUP_MS = 200;
/**
* Pacing state for one runtime-work poll.
*
* Per poll, never per module: whether the host's timers arrive is not a
* property of the module. A host can lose its timers between two disposals,
* and in the deferred shape every instance shares this module — one healthy
* instance must not disarm the fallback for the next one.
*/
function __createWasmRuntimePollPace() {
	return {
		arrivals: 0,
		settleTurn: void 0,
		turnTimerDueAt: 0
	};
}
/**
* The backup that ends a turn whose timer is never going to arrive.
*
* Once the poll paces on the timer alone it has nothing left to fall back on
* if the host's timers stop mid-poll: the turn that armed the dead timer is
* the turn that parks, and a parked poll schedules nothing that could notice.
* So every turn arms one of these before it yields, and each one compares due
* times instead of measuring how long the parked turn has been waiting.
*
* Invariant: a parked turn is ended by the newest backup that was armed while
* the host's timers still worked, and a backup ends a turn only when that
* turn's own timer was already due a whole window before the backup itself.
* Neither half turns on how far apart the arms happen to fall — what bounds
* the rescue is how far back that newest live backup is:
*
* - *Ends it.* Hosts run timers in due order, so a backup that runs while a
*   turn due a whole window earlier is still parked proves that turn's timer
*   was dropped rather than merely late. That same comparison is what leaves a
*   healthy host alone: there the turn's timer has already run and cleared
*   `settleTurn` before any backup due after it can look.
* - *Two turns back, not one.* A turn that ended does not prove its own timer
*   arrived: until `…_TRUSTED_ARRIVALS` is reached every turn arms both
*   primitives and the macrotask wins, so such a turn can end with its own
*   timer — and the backup armed one line before it — already dead. The
*   arrival that then flips the poll onto the timer alone can itself be a
*   timer armed before the host's timers died. So the turn that parks can sit
*   two turns past the last live arm, and the newest live backup is due
*   `…_BACKUP_MS` less *two* turn lengths after that turn's own timer.
*   Arming on every turn is what holds it to two, rather than however far back
*   a throttle last let one through.
* - *Ceiling.* Coverage therefore holds while two consecutive poll turns fit
*   inside `…_BACKUP_MS` less the slack and one interval: 149 ms, so 74 ms
*   per turn (measured: a 74 ms turn is still rescued, a 75 ms one parks).
*   Past that the turn stays parked and the disposal promise never settles.
*   The bound is deliberate: reaching it takes a host that drops timers
*   mid-poll *and* keeps every poll turn busy for more than 74 ms, and neither
*   Node nor WebContainer — the hosts that run the threaded artifact — does
*   the second.
*
* The poll then goes back to arming both primitives until two fresh arrivals
* prove the timers again. A host that stops running the timers it has
* *already* accepted leaves nothing to fire, and the disposal promise stays
* pending rather than wedging the thread — the same outcome as a blocking
* closure that never returns. Unreferenced wherever the host allows it: the
* poll's own turn timers are what keep the loop alive, never these.
*/
function __armWasmRuntimePollStallBackup(__pace) {
	const __setTimer = globalThis.setTimeout;
	if (typeof __setTimer !== "function") return;
	const __dueAt = Date.now() + __WASM_RUNTIME_WORK_POLL_BACKUP_MS;
	let __handle;
	try {
		__handle = __setTimer(() => {
			const __settleTurn = __pace.settleTurn;
			if (!__settleTurn || __pace.turnTimerDueAt > __dueAt - __WASM_RUNTIME_WORK_POLL_STALL_MS) return;
			__pace.arrivals = 0;
			__pace.settleTurn = void 0;
			__settleTurn();
		}, __WASM_RUNTIME_WORK_POLL_BACKUP_MS);
	} catch {
		return;
	}
	if (__handle && typeof __handle.unref === "function") try {
		__handle.unref();
	} catch {}
}
/**
* One turn of the runtime-work poll.
*
* `__scheduleTimer` falls back to the macrotask scheduler when `setTimeout` is
* missing or throws, but not when it is present, returns a handle and never
* fires — fake timers in a test suite that disposes from an `afterEach`, or a
* host whose timers belong to an IO context that is already gone. That host
* would park this poll forever, and the poll is unbounded, so nothing would
* ever call `…_finish`.
*
* Arm both primitives until timers armed by this poll have arrived twice, and
* let whichever lands first end the turn; the loser resolves nothing. A host
* with working timers therefore pays the double arming for the first turn or
* two — the macrotask wins the race, but the timers behind it still arrive and
* are counted — and paces on the timer alone from then on, instead of spinning
* the loop on a zero-delay queue. A host whose timers never arrive keeps both,
* and the macrotask is what keeps the poll moving. A host whose timers stop
* after proving themselves is caught by `__armWasmRuntimePollStallBackup`,
* which ends the parked turn and puts this poll back on both.
*/
function __yieldWasmRuntimePollTurn(__pace) {
	__armWasmRuntimePollStallBackup(__pace);
	return new Promise((resolve) => {
		let __settled = false;
		const __settle = () => {
			if (__settled) return;
			__settled = true;
			if (__pace.settleTurn === __settle) __pace.settleTurn = void 0;
			resolve();
		};
		__scheduleTimer(() => {
			__pace.arrivals++;
			__settle();
		}, __WASM_RUNTIME_WORK_POLL_INTERVAL_MS);
		const __turnTimerDueAt = Date.now() + __WASM_RUNTIME_WORK_POLL_INTERVAL_MS;
		if (__pace.arrivals < __WASM_RUNTIME_WORK_POLL_TRUSTED_ARRIVALS) {
			__scheduleMacrotask(__settle);
			return;
		}
		__pace.settleTurn = __settle;
		__pace.turnTimerDueAt = __turnTimerDueAt;
	});
}
/**
* Yield event-loop turns until the addon reports its runtime work finished.
*
* The window between `napi_prepare_wasm_env_cleanup_begin` and
* `…_finish` — the turns are the entire point of splitting the barrier, because
* on a threaded artifact the work `…_finish` joins can itself be waiting for a
* JavaScript turn from this very thread.
*
* Unbounded, for the same reason the async-work wait above is: giving up means
* calling `…_finish`, which joins on this thread, and the work it would join is
* the work waiting for a turn from this thread — so a bound does not end the
* wait, it only moves it somewhere the JavaScript thread can no longer be
* reached. A blocking closure that never returns keeps the disposal promise
* pending instead. The host contract is in `crates/async-runtime/README.md`: a
* blocking closure must never wait on a JavaScript turn.
*/
async function __pollWasmRuntimeWork(__workPending) {
	const __pace = __createWasmRuntimePollPace();
	for (;;) {
		await __yieldWasmRuntimePollTurn(__pace);
		try {
			if (!__workPending()) return;
		} catch {
			return;
		}
	}
}
const __WASI_ASYNC_WORK_POLL_INTERVAL_MS = 1;
/**
* Settles this instance's outstanding `napi_async_work` before the teardown
* that would strand it.
*
* The same hole the eager loaders had, and the same fix: the environment
* cleanup barrier covers promise settlements queued on the threadsafe-function
* queue and says nothing about `napi_async_work`, so destroying the context
* with a work still outstanding leaves its completion callback with nowhere to
* run and its promise unsettled forever.
*
* This flavor is threadless, so `compute` runs on the JavaScript thread inside
* the macrotask that dequeued it: while this is running, any outstanding work
* is queued rather than executing, and `napi_wasm_cancel_pending_async_work`
* can take all of it. The poll is still what decides when the drain is done —
* cancellation delivers those completions from a later macrotask, not
* synchronously.
*
* Per instance, from that instance's own exports: two instances of this loader
* have separate registries and must not wait on each other.
*
* Both exports are optional, so an addon built against a napi crate that
* predates them keeps the previous behavior.
*
* Returns nothing when there is nothing outstanding, which keeps disposal
* synchronous in the common case. No deadline: giving up would destroy the
* environment with a completion callback still owed.
*/
function __drainInstanceAsyncWork(__instance) {
	const __exports = __instance?.exports;
	const __pending = __exports?.napi_wasm_async_work_pending;
	const __cancelPending = __exports?.napi_wasm_cancel_pending_async_work;
	if (typeof __pending !== "function" || typeof __cancelPending !== "function") return;
	const __readPending = () => {
		try {
			return __pending();
		} catch (__error) {
			if (__error instanceof globalThis.WebAssembly.RuntimeError) return 0;
			throw __error;
		}
	};
	if (!__readPending()) return;
	try {
		__cancelPending();
	} catch {}
	if (!__readPending()) return;
	return (async () => {
		while (__readPending()) await new Promise((__resolve) => {
			__scheduleTimer(__resolve, __WASI_ASYNC_WORK_POLL_INTERVAL_MS);
		});
	})();
}
function __createLifecycleReentryError(__operation) {
	const __error = /* @__PURE__ */ new Error(__operation + "() cannot run while an emnapi Context.destroy() call is still active; await the original cleanup promise instead.");
	__error.code = "ERR_NAPI_WASI_LIFECYCLE_REENTRY";
	return __error;
}
const __managedEmnapiContextDestroyers = /* @__PURE__ */ new Set();
let __managedCleanupProcess;
let __managedBeforeExitListener;
let __managedDestroyPromise;
let __managedDestroyersInFlight;
let __managedBeforeExitRegistrationRetryCount = 0;
let __managedBeforeExitRegistrationRetryScheduled = false;
let __moduleLifecycleDestroyDepth = 0;
function __removeManagedEmnapiCleanupListeners() {
	const __process = __managedCleanupProcess;
	const __beforeExitListener = __managedBeforeExitListener;
	__managedCleanupProcess = void 0;
	__managedBeforeExitListener = void 0;
	__managedBeforeExitRegistrationRetryCount = 0;
	if (__process && __beforeExitListener) try {
		__process.removeListener("beforeExit", __beforeExitListener);
	} catch {}
}
function __scheduleManagedBeforeExitListenerRegistration() {
	if (!__managedCleanupProcess || __managedBeforeExitListener || __managedEmnapiContextDestroyers.size === 0 || __managedBeforeExitRegistrationRetryScheduled || __managedBeforeExitRegistrationRetryCount >= 3) return;
	__managedBeforeExitRegistrationRetryScheduled = true;
	__managedBeforeExitRegistrationRetryCount++;
	queueMicrotask(() => {
		__managedBeforeExitRegistrationRetryScheduled = false;
		if (!__managedCleanupProcess || __managedBeforeExitListener || __managedEmnapiContextDestroyers.size === 0) return;
		try {
			__registerManagedBeforeExitListener();
		} catch {}
	});
}
function __registerManagedBeforeExitListener() {
	if (!__managedCleanupProcess || __managedBeforeExitListener) return;
	try {
		__managedCleanupProcess.once("beforeExit", __destroyManagedEmnapiContextsBeforeExit);
	} catch (error) {
		__scheduleManagedBeforeExitListenerRegistration();
		throw error;
	}
	__managedBeforeExitListener = __destroyManagedEmnapiContextsBeforeExit;
	__managedBeforeExitRegistrationRetryCount = 0;
}
function __settleManagedEmnapiContextDestroy(__promise) {
	if (__managedDestroyPromise === __promise) {
		__managedDestroyPromise = void 0;
		__managedDestroyersInFlight = void 0;
	}
	if (__managedEmnapiContextDestroyers.size === 0) {
		__removeManagedEmnapiCleanupListeners();
		return;
	}
	try {
		__registerManagedBeforeExitListener();
	} catch {}
}
function __destroyManagedEmnapiContexts(__excludedDestroyers) {
	if (__managedDestroyPromise) return __managedDestroyPromise;
	const __destroyers = Array.from(__managedEmnapiContextDestroyers).filter((__destroy) => !__excludedDestroyers?.has(__destroy));
	if (__destroyers.length === 0) return Promise.resolve();
	let __resolveDestroy;
	let __rejectDestroy;
	const __promise = new Promise((resolve, reject) => {
		__resolveDestroy = resolve;
		__rejectDestroy = reject;
	});
	__managedDestroyPromise = __promise;
	__managedDestroyersInFlight = new Set(__destroyers);
	Promise.all(__destroyers.map((__destroy) => {
		try {
			return Promise.resolve(__destroy()).then(() => ({ failed: false }), (error) => ({
				failed: true,
				error
			}));
		} catch (error) {
			return {
				failed: true,
				error
			};
		}
	})).then((__results) => {
		let __primaryError;
		let __failed = false;
		for (const __result of __results) {
			if (!__result.failed) continue;
			if (!__failed) {
				__failed = true;
				__primaryError = __result.error;
			} else __attachCleanupError(__primaryError, __result.error);
		}
		if (__failed) __rejectDestroy(__primaryError);
		else __resolveDestroy();
	}, __rejectDestroy);
	__promise.then(() => {
		__settleManagedEmnapiContextDestroy(__promise);
	}, () => {
		__settleManagedEmnapiContextDestroy(__promise);
	});
	return __promise;
}
async function __drainManagedEmnapiContexts(__excludedDestroyers) {
	const __attemptedDestroyers = new Set(__excludedDestroyers);
	let __primaryError;
	let __failed = false;
	while (true) {
		let __promise = __managedDestroyPromise;
		let __destroyers = __managedDestroyersInFlight;
		if (!__promise) {
			__promise = __destroyManagedEmnapiContexts(__attemptedDestroyers);
			__destroyers = __managedDestroyersInFlight;
			if (!__destroyers) break;
		}
		for (const __destroy of __destroyers) __attemptedDestroyers.add(__destroy);
		try {
			await __promise;
		} catch (error) {
			if (!__failed) {
				__failed = true;
				__primaryError = error;
			} else __attachCleanupError(__primaryError, error);
		}
	}
	if (__failed) throw __primaryError;
}
function __destroyManagedEmnapiContextsBeforeExit() {
	__managedBeforeExitListener = void 0;
	if (__managedDestroyPromise) return;
	__destroyManagedEmnapiContexts().catch((error) => {
		queueMicrotask(() => {
			throw error;
		});
	});
}
function __registerManagedEmnapiContext(__process, __destroy) {
	__managedEmnapiContextDestroyers.add(__destroy);
	if (!__managedCleanupProcess && __process && typeof __process.once === "function" && typeof __process.removeListener === "function") __managedCleanupProcess = __process;
	let __registered = true;
	return () => {
		if (!__registered) return;
		__registered = false;
		__managedEmnapiContextDestroyers.delete(__destroy);
		if (__managedEmnapiContextDestroyers.size === 0) __removeManagedEmnapiCleanupListeners();
	};
}
async function __createManagedEmnapiContext(__prepareEnvCleanup, __isPreparingEnvCleanup) {
	const __process = typeof process === "object" && process !== null ? process : void 0;
	const __releaseAutoDestroyListener = __captureEmnapiAutoDestroyListener(__process);
	let __emnapiContext;
	let __contextInitializationError;
	let __contextInitializationFailed = false;
	try {
		__emnapiContext = __wrapEmnapiContextDestroyForSettlement(createContext$1({ autoDestroy: false }), __prepareEnvCleanup, __isPreparingEnvCleanup);
		__emnapiContext.suppressDestroy();
	} catch (error) {
		__contextInitializationError = error;
		__contextInitializationFailed = true;
	} finally {
		__releaseAutoDestroyListener?.(__emnapiContext !== void 0 && !__supportsContextAutoDestroyOption(__emnapiContext));
	}
	if (__emnapiContext === void 0) throw __contextInitializationError;
	let __disposed = false;
	let __destroying = false;
	let __destroyPromise;
	let __cleanupRegistered = false;
	let __unregisterCleanup;
	const __destroy = (__blocksModuleLifecycle = false) => {
		if (__disposed) return;
		if (__destroying) throw __createLifecycleReentryError("dispose");
		if (__destroyPromise) return __destroyPromise;
		__destroying = true;
		let __result;
		const __finishDestroyInvocation = () => {
			__destroying = false;
		};
		const __finishModuleLifecycleDestroy = () => {
			if (__blocksModuleLifecycle) {
				__blocksModuleLifecycle = false;
				__moduleLifecycleDestroyDepth--;
			}
		};
		if (__blocksModuleLifecycle) __moduleLifecycleDestroyDepth++;
		try {
			__prepareEnvCleanup?.();
			if (__isPreparingEnvCleanup?.()) throw __createLifecycleReentryError("dispose");
			__result = __emnapiContext.destroy();
		} catch (error) {
			__finishDestroyInvocation();
			__finishModuleLifecycleDestroy();
			throw error;
		}
		let __then;
		try {
			if (__result !== null && (typeof __result === "object" || typeof __result === "function")) __then = __result.then;
		} catch (error) {
			__finishDestroyInvocation();
			__finishModuleLifecycleDestroy();
			throw error;
		}
		if (typeof __then === "function") {
			let __resolveResult;
			let __rejectResult;
			const __promise = new Promise((resolve, reject) => {
				__resolveResult = resolve;
				__rejectResult = reject;
			}).then((value) => {
				__finishDestroyInvocation();
				__finishModuleLifecycleDestroy();
				__disposed = true;
				__destroyPromise = void 0;
				__unregisterCleanup?.();
				return value;
			}, (error) => {
				__finishDestroyInvocation();
				__finishModuleLifecycleDestroy();
				__destroyPromise = void 0;
				throw error;
			});
			__destroyPromise = __promise;
			try {
				Reflect.apply(__then, __result, [__resolveResult, __rejectResult]);
			} catch (error) {
				__rejectResult(error);
			}
			return __promise;
		}
		__finishDestroyInvocation();
		__finishModuleLifecycleDestroy();
		__disposed = true;
		__unregisterCleanup?.();
	};
	const __destroyForModuleLifecycle = () => __destroy(true);
	const __registerCleanup = (__beforeExitDestroy = __destroyForModuleLifecycle) => {
		if (__cleanupRegistered || __disposed) return;
		__unregisterCleanup = __registerManagedEmnapiContext(__process, __beforeExitDestroy);
		__cleanupRegistered = true;
		__registerManagedBeforeExitListener();
	};
	if (__contextInitializationFailed) {
		let __registrationError;
		let __registrationFailed = false;
		try {
			__registerCleanup();
		} catch (error) {
			__attachCleanupError(__contextInitializationError, error);
			__registrationError = error;
			__registrationFailed = true;
		}
		try {
			await __destroyForModuleLifecycle();
		} catch (error) {
			__attachCleanupError(__registrationFailed ? __registrationError : __contextInitializationError, error);
			try {
				__registerManagedBeforeExitListener();
			} catch {}
		}
		throw __contextInitializationError;
	}
	return {
		context: __emnapiContext,
		destroy: __destroy,
		destroyForModuleLifecycle: __destroyForModuleLifecycle,
		registerCleanup: __registerCleanup
	};
}
async function __createInstance(__wasmInput, __options, __beforeExitDestroy, __onManagedDestroyer) {
	const __module = await __resolveModule(__wasmInput);
	const __wasi = new WASI({ version: "preview1" });
	const __wasmMemory = __resolveInstanceMemory(__options);
	let __lifecycleState = "pending";
	let __destroyEmnapiContext;
	let __destroyOwnedContext;
	let __destroyManagedOwnedContext;
	let __napiInstance;
	let __wasmEnvCleanupRan = false;
	let __wasmEnvCleanupPrepared = false;
	let __wasmEnvCleanupPreparing = false;
	let __finishParkedEnvCleanup;
	let __wasmEnvCleanupYielding = false;
	let __wasmEnvSettlementLossReported = false;
	let __wasmEnvCleanupDrained = false;
	let __wasmEnvCleanupDrainPromise;
	const __isPreparingEnvCleanup = () => __wasmEnvCleanupPreparing;
	/**
	* Say so when the barrier leaves settlements queued and nothing is left that
	* could deliver them.
	*
	* Only `dispose()` and the initialization rollback yield the event-loop turns
	* @emnapi/core needs to dispatch its queue. Every other caller of the barrier
	* destroys in the same turn — a raw `Context.destroy()`, the managed
	* beforeExit teardown — and `Context.destroy()` runs the threadsafe
	* function's cleanup hook, which drains that queue with a null env and
	* discards it. The promises those settlements were for then hang forever,
	* silently.
	*
	* Loud, once, and never throwing: this runs from inside `Context.destroy()`,
	* where throwing would take the whole teardown down with it. Destroying
	* anyway is still the right trade — the queue is already unreachable by then.
	*/
	const __reportUnreachedSettlements = () => {
		if (__wasmEnvCleanupYielding || __wasmEnvSettlementLossReported) return;
		const __pending = __napiInstance?.exports.napi_wasm_env_cleanup_pending;
		if (typeof __pending !== "function") return;
		let __queued;
		try {
			__queued = __pending();
		} catch {
			return;
		}
		if (!__queued) return;
		__wasmEnvSettlementLossReported = true;
		try {
			const __consoleHost = globalThis.console;
			if (__consoleHost && typeof __consoleHost.error === "function") __consoleHost.error("napi-rs: the wasm environment is being destroyed with " + __queued + " queued promise settlement(s). Context.destroy() discards them, so those promises never settle. Dispose the instance instead: only dispose() yields the event-loop turns the settlements need.");
		} catch {}
	};
	const __prepareEnvCleanup = () => {
		if (__wasmEnvCleanupPrepared) return;
		const __finishParked = __finishParkedEnvCleanup;
		if (__finishParked !== void 0) {
			__finishParked();
			__reportUnreachedSettlements();
			return;
		}
		if (__wasmEnvCleanupPreparing) return;
		const __prepareWasmEnvCleanup = __napiInstance?.exports.napi_prepare_wasm_env_cleanup;
		if (typeof __prepareWasmEnvCleanup === "function") {
			__wasmEnvCleanupPreparing = true;
			try {
				__prepareWasmEnvCleanup();
			} finally {
				__wasmEnvCleanupPreparing = false;
			}
			__wasmEnvCleanupRan = true;
			__reportUnreachedSettlements();
		}
		__wasmEnvCleanupPrepared = true;
	};
	/**
	* The barrier for the callers that can yield: `__prepareEnvCleanup` with real
	* event-loop turns in the middle.
	*
	* `napi_prepare_wasm_env_cleanup` waits — it returns only once the addon's
	* async runtime has quiesced, and the work it waits for can itself be waiting
	* for a JavaScript turn from this thread. The addon's two-phase form splits
	* that: `…_begin` stops the runtime without joining and reports whether
	* anything is still live, `napi_wasm_runtime_work_pending` answers that again
	* without blocking, and `…_finish` joins.
	*
	* The poll is unbounded — see `__pollWasmRuntimeWork` — but a caller that
	* cannot yield closes the handshake itself rather than waiting for it, so
	* `…_finish` still runs on every teardown path. Feature-detected like every
	* other export here, and returns nothing whenever the handshake finished
	* without yielding.
	*/
	const __prepareEnvCleanupWithTurns = () => {
		if (__wasmEnvCleanupPrepared || __wasmEnvCleanupPreparing) return;
		const __exports = __napiInstance?.exports;
		const __begin = __exports?.napi_prepare_wasm_env_cleanup_begin;
		const __finish = __exports?.napi_prepare_wasm_env_cleanup_finish;
		if (typeof __begin !== "function" || typeof __finish !== "function") {
			__wasmEnvCleanupYielding = true;
			try {
				__prepareEnvCleanup();
			} finally {
				__wasmEnvCleanupYielding = false;
			}
			return;
		}
		const __workPending = __exports?.napi_wasm_runtime_work_pending;
		__wasmEnvCleanupPreparing = true;
		let __live;
		try {
			__live = __begin();
		} catch (__error) {
			__wasmEnvCleanupPreparing = false;
			throw __error;
		}
		__wasmEnvCleanupRan = true;
		const __finishEnvCleanup = () => {
			if (__wasmEnvCleanupPrepared) return;
			__finishParkedEnvCleanup = void 0;
			try {
				__finish();
			} finally {
				__wasmEnvCleanupPreparing = false;
			}
			__wasmEnvCleanupPrepared = true;
		};
		if (!__live || typeof __workPending !== "function") {
			__finishEnvCleanup();
			return;
		}
		__finishParkedEnvCleanup = __finishEnvCleanup;
		return __pollWasmRuntimeWork(__workPending).then(__finishEnvCleanup, __finishEnvCleanup);
	};
	const __drainAfterEnvCleanup = () => {
		if (!__wasmEnvCleanupRan) return;
		const __drained = __drainWasmEnvCleanup(__napiInstance);
		if (!__drained || typeof __drained.then !== "function") {
			__wasmEnvCleanupDrained = true;
			return;
		}
		return __drained.then((__value) => {
			__wasmEnvCleanupDrained = true;
			return __value;
		});
	};
	const __prepareForDisposal = () => {
		if (__wasmEnvCleanupDrained) return;
		if (__wasmEnvCleanupDrainPromise) return __wasmEnvCleanupDrainPromise;
		const __prepared = __prepareEnvCleanupWithTurns();
		const __settled = __prepared && typeof __prepared.then === "function" ? __prepared.then(__drainAfterEnvCleanup) : __drainAfterEnvCleanup();
		if (!__settled || typeof __settled.then !== "function") return;
		const __tracked = __settled.then((__value) => {
			__wasmEnvCleanupDrainPromise = void 0;
			return __value;
		}, (__error) => {
			__wasmEnvCleanupDrainPromise = void 0;
			throw __error;
		});
		__wasmEnvCleanupDrainPromise = __tracked;
		return __tracked;
	};
	let __disposed = false;
	const __runInstanceDisposal = async () => {
		if (__lifecycleState !== "failed") __lifecycleState = "disposal";
		const __asyncWorkDrained = __drainInstanceAsyncWork(__napiInstance);
		if (__asyncWorkDrained) await __asyncWorkDrained;
		const __drained = __prepareForDisposal();
		if (__drained) await __drained;
		const __result = await (__beforeExitDestroy ? __destroyManagedOwnedContext() : __destroyOwnedContext());
		if (!__disposed) {
			__disposed = true;
			__liveInstances -= 1;
		}
		return __result;
	};
	let __instanceDisposePromise;
	/**
	* The disposal frame runs the barrier, and the barrier settles the promises it
	* cancels synchronously — so a promise hook firing inside it can call this
	* same instance's dispose() again while the first call is still in its drain.
	* That nested call finds the barrier flagged in flight, prepares nothing,
	* drains nothing, and falls straight through to the context destroyer, whose
	* `Context.destroy()` hits the wrapper's in-flight no-op. It would record a
	* destruction that never happened, and the outer frame would then skip the
	* real one: both disposals resolve, no cleanup hook runs, the context stays
	* retained.
	*
	* Memoize before any of that starts, exactly like the eager loaders'
	* `__disposeWasiBinding`, so there is only ever one disposal frame per
	* instance and a reentrant caller awaits it instead of racing it. Cleared on
	* rejection: a drain that failed has to stay retryable.
	*/
	const __disposeInstance = () => {
		if (__instanceDisposePromise) return __instanceDisposePromise;
		let __resolveDispose;
		let __rejectDispose;
		const __disposePromise = new Promise((__resolve, __reject) => {
			__resolveDispose = __resolve;
			__rejectDispose = __reject;
		});
		__instanceDisposePromise = __disposePromise;
		__runInstanceDisposal().then(__resolveDispose, (__error) => {
			__instanceDisposePromise = void 0;
			__rejectDispose(__error);
		});
		return __disposePromise;
	};
	const __destroyBeforeExit = __beforeExitDestroy ? async () => {
		if (__lifecycleState === "failed") {
			await __destroyManagedOwnedContext();
			return;
		}
		__lifecycleState = "disposal";
		try {
			await __beforeExitDestroy();
		} catch (error) {
			if (__lifecycleState !== "failed") throw error;
			await __destroyManagedOwnedContext();
		}
	} : void 0;
	const { context: __emnapiContext, destroy, destroyForModuleLifecycle, registerCleanup: __registerCleanup } = await __createManagedEmnapiContext(__prepareEnvCleanup, __isPreparingEnvCleanup);
	__destroyEmnapiContext = destroy;
	__destroyOwnedContext = () => __destroyEmnapiContext();
	__destroyManagedOwnedContext = destroyForModuleLifecycle;
	try {
		if (__destroyBeforeExit) {
			__onManagedDestroyer(__destroyBeforeExit);
			await __registerCleanup(__destroyBeforeExit);
		}
		const __instantiateWithModule = (__targetModule) => instantiateNapiModule(__targetModule, {
			context: __emnapiContext,
			asyncWorkPoolSize: 0,
			plugins: [emnapiAsyncWorkPlugin, emnapiTSFNPlugin],
			wasi: __wasi,
			overwriteImports(importObject) {
				importObject.env = {
					...importObject.env,
					...importObject.napi,
					...importObject.emnapi,
					memory: __wasmMemory
				};
				return importObject;
			},
			beforeInit({ instance }) {
				__napiInstance = instance;
				for (const name of Object.keys(instance.exports)) if (name.startsWith("__napi_register__")) instance.exports[name]();
			}
		});
		let __instantiatePromise;
		try {
			__instantiatePromise = __instantiateWithModule(__module);
		} catch (__instantiateError) {
			if (__instantiateError instanceof TypeError && __instantiateError.message === "Invalid wasm source" && !(__module instanceof WebAssembly.Module)) __instantiatePromise = __instantiateWithModule(await __normalizeModuleForEmnapi(__module));
			else throw __instantiateError;
		}
		const { instance: __loadedInstance, napiModule: __napiModule } = await __instantiatePromise;
		__napiInstance = __loadedInstance;
		__napiStampBindingTarget(__napiModule.exports, __napiBindingTarget);
		if (__lifecycleState === "pending") __lifecycleState = "succeeded";
		__createdInstances += 1;
		__liveInstances += 1;
		return {
			exports: __napiModule.exports,
			get memory() {
				return __wasmMemory;
			},
			get memoryBytes() {
				return __disposed ? 0 : __wasmMemory.buffer.byteLength;
			},
			get disposed() {
				return __disposed;
			},
			dispose: __disposeInstance
		};
	} catch (error) {
		__lifecycleState = "failed";
		let __settlementsUnreached = false;
		try {
			const __asyncWorkDrained = __drainInstanceAsyncWork(__napiInstance);
			if (__asyncWorkDrained) await __asyncWorkDrained;
			const __drained = __prepareForDisposal();
			if (__drained) await __drained;
		} catch (drainError) {
			__attachCleanupError(error, drainError);
			__settlementsUnreached = true;
		}
		let __registrationError;
		let __registrationFailed = false;
		if (!__beforeExitDestroy) try {
			await __registerCleanup();
		} catch (registrationError) {
			__attachCleanupError(error, registrationError);
			__registrationError = registrationError;
			__registrationFailed = true;
		}
		if (__settlementsUnreached) {
			try {
				__registerManagedBeforeExitListener();
			} catch {}
			throw error;
		}
		try {
			await __destroyManagedOwnedContext();
		} catch (disposeError) {
			__attachCleanupError(__registrationFailed ? __registrationError : error, disposeError);
			try {
				__registerManagedBeforeExitListener();
			} catch {}
		}
		throw error;
	}
}
let __defaultModulePromise;
let __defaultInstancePromise;
let __defaultDisposePromise;
let __defaultDisposalStarted = false;
const __defaultManagedDestroyers = /* @__PURE__ */ new WeakMap();
let __moduleDisposePromise;
/**
* Instantiate a module-local singleton. Concurrent and repeated calls
* with the same module share one instance and one Memory allocation.
*/
function instantiate(__wasmInput) {
	const __modulePromise = __resolveModule(__wasmInput);
	if (__moduleLifecycleDestroyDepth !== 0) {
		__modulePromise.catch(() => {});
		return Promise.reject(__createLifecycleReentryError("instantiate"));
	}
	if (__moduleDisposePromise) {
		__modulePromise.catch(() => {});
		return __moduleDisposePromise.then(() => instantiate(__modulePromise));
	}
	if (__defaultDisposalStarted) {
		__modulePromise.catch(() => {});
		return (__defaultDisposePromise ?? dispose()).then(() => instantiate(__modulePromise));
	}
	if (!__defaultInstancePromise) {
		__defaultModulePromise = __modulePromise;
		const __instancePromise = __modulePromise.then((__module) => __createInstance(__module, void 0, __disposeDefaultInstance, (__managedDestroyer) => {
			__defaultManagedDestroyers.set(__instancePromise, __managedDestroyer);
		}));
		__defaultInstancePromise = __instancePromise;
		__instancePromise.catch(() => {
			if (__defaultInstancePromise === __instancePromise) {
				__defaultInstancePromise = void 0;
				__defaultModulePromise = void 0;
			}
		});
		return __instancePromise.then((__instance) => __instance.exports);
	}
	const __defaultModulePromiseForCall = __defaultModulePromise;
	const __defaultInstancePromiseForCall = __defaultInstancePromise;
	return Promise.all([__defaultModulePromiseForCall, __modulePromise]).then(async ([__defaultModule, __module]) => {
		if (__defaultModule !== __module) throw new Error("instantiate() already owns a different WebAssembly.Module; call dispose() first or use createInstance() for independent instances.");
		return (await __defaultInstancePromiseForCall).exports;
	});
}
async function __disposeDefaultInstance(__onDestroy) {
	if (__defaultDisposePromise) return __defaultDisposePromise;
	const __instancePromise = __defaultInstancePromise;
	if (!__instancePromise) {
		__defaultDisposalStarted = false;
		return;
	}
	__defaultDisposalStarted = true;
	const __disposePromise = (async () => {
		let __instance;
		try {
			__instance = await __instancePromise;
		} catch (error) {
			const __managedDestroyer = __defaultManagedDestroyers.get(__instancePromise);
			if (__managedDestroyer) __onDestroy?.(__managedDestroyer);
			__defaultManagedDestroyers.delete(__instancePromise);
			throw error;
		}
		const __managedDestroyer = __defaultManagedDestroyers.get(__instancePromise);
		if (__managedDestroyer) __onDestroy?.(__managedDestroyer);
		await __instance.dispose();
		if (__defaultInstancePromise === __instancePromise) {
			__defaultInstancePromise = void 0;
			__defaultModulePromise = void 0;
			__defaultDisposalStarted = false;
		}
		__defaultManagedDestroyers.delete(__instancePromise);
	})();
	__defaultDisposePromise = __disposePromise;
	try {
		await __disposePromise;
	} finally {
		if (__defaultDisposePromise === __disposePromise) __defaultDisposePromise = void 0;
	}
}
async function __dispose() {
	let __defaultDisposeError;
	let __defaultDisposeFailed = false;
	let __attemptedDefaultDestroyer;
	try {
		await __disposeDefaultInstance((__destroyer) => {
			__attemptedDefaultDestroyer = __destroyer;
		});
	} catch (error) {
		__defaultDisposeError = error;
		__defaultDisposeFailed = true;
	}
	const __excludedDestroyers = /* @__PURE__ */ new Set();
	if (__defaultDisposeFailed && __attemptedDefaultDestroyer) __excludedDestroyers.add(__attemptedDefaultDestroyer);
	try {
		await __drainManagedEmnapiContexts(__excludedDestroyers);
	} catch (error) {
		if (!__defaultDisposeFailed) throw error;
		if (error !== __defaultDisposeError) __attachCleanupError(__defaultDisposeError, error);
	}
	if (__defaultDisposeFailed) throw __defaultDisposeError;
}
/**
* Dispose the singleton created by instantiate(). A later call may create a
* fresh instance, including from a different module. This also retries cleanup
* retained after a failed initialization rollback.
*/
function dispose() {
	if (__moduleLifecycleDestroyDepth !== 0) return Promise.reject(__createLifecycleReentryError("dispose"));
	if (__moduleDisposePromise) return __moduleDisposePromise;
	let __resolveDispose;
	let __rejectDispose;
	const __promise = new Promise((resolve, reject) => {
		__resolveDispose = resolve;
		__rejectDispose = reject;
	});
	__moduleDisposePromise = __promise;
	__dispose().then(__resolveDispose, __rejectDispose);
	__promise.then(() => {
		if (__moduleDisposePromise === __promise) __moduleDisposePromise = void 0;
	}, () => {
		if (__moduleDisposePromise === __promise) __moduleDisposePromise = void 0;
	});
	return __promise;
}
// chessdown-node-wasm.wasm32-wasip1.wasm?url
var chessdown_node_wasm_wasm32_wasip1_default = new URL("worker.wasm", import.meta.url).href;
// src/worker.ts
/**
* Runs in a worker: loads the build without threads, holds one game, and
* answers one call at a time. Everything it needs is bundled into this one
* file, and the `.wasm` sits beside it, so the two can be served from
* anywhere together.
*/
/** The one game. Beginning another puts it in this one's place. */
let held;
/** Says a thing to the page, checked against what the page expects to hear. */
function tell(said) {
	globalThis.postMessage(said);
}
function message(error) {
	return error instanceof Error ? error.message : String(error);
}
/**
* The build, compiled. A browser compiles a `.wasm` as it arrives only when the
* server calls it `application/wasm`; from a server that does not, the whole
* file is taken first and compiled then.
*/
async function compiled() {
	const response = await fetch(chessdown_node_wasm_wasm32_wasip1_default);
	if (!response.ok) throw new Error(`the build was not found beside the worker (${response.status} for ${chessdown_node_wasm_wasm32_wasip1_default})`);
	return (response.headers.get("content-type") ?? "").startsWith("application/wasm") ? WebAssembly.compileStreaming(response) : WebAssembly.compile(await response.arrayBuffer());
}
/**
* The build, compiled and started, with the page told which it is; or nothing,
* with the page told why.
*/
async function start() {
	try {
		const build = await instantiate(await compiled());
		tell({
			type: "ready",
			target: build.__napiBindingTarget
		});
		return build;
	} catch (error) {
		tell({
			type: "broken",
			message: message(error)
		});
		return;
	}
}
/** The game there is. A verb of a game asked before one has begun is the caller's mistake. */
function playing() {
	if (!held) throw new Error("no game has begun: begin one with start or fromFen");
	return held;
}
/**
* A snapshot with the name of its game on it. The worker's count of the
* game's changes is brought up to the snapshot's as it goes by.
*/
function named(of, snapshot) {
	of.revision = snapshot.revision;
	return {
		...snapshot,
		gameId: of.gameId
	};
}
/**
* Takes a game in the place of the one held, under the name the page gave
* it, and gives its first snapshot. A game that could not be begun never
* gets here, so the one held stays.
*/
function begin(game, gameId) {
	held = {
		game,
		gameId,
		revision: 0
	};
	return named(held, game.snapshot());
}
function answer(build, call) {
	const { id } = call;
	switch (call.verb) {
		case "start": return {
			type: "answer",
			id,
			verb: call.verb,
			value: begin(build.ChessDown.start(...call.args), call.gameId)
		};
		case "fromFen": return {
			type: "answer",
			id,
			verb: call.verb,
			value: begin(build.ChessDown.fromFen(...call.args), call.gameId)
		};
		case "startFen": return {
			type: "answer",
			id,
			verb: call.verb,
			value: build.ChessDown.startFen(...call.args)
		};
		case "scharnaglOf": return {
			type: "answer",
			id,
			verb: call.verb,
			value: build.ChessDown.scharnaglOf(...call.args)
		};
		case "play": {
			const here = playing();
			const [uci, meant] = call.args;
			if (meant !== void 0 && (meant.gameId !== here.gameId || meant.revision !== here.revision)) return {
				type: "answer",
				id,
				verb: call.verb,
				value: {
					type: "rejected",
					reason: "stale"
				}
			};
			const played = here.game.play(uci);
			if (played.type === "played") return {
				type: "answer",
				id,
				verb: call.verb,
				value: {
					type: "played",
					snapshot: named(here, played.snapshot)
				}
			};
			return {
				type: "answer",
				id,
				verb: call.verb,
				value: played
			};
		}
		case "undo": {
			const here = playing();
			return {
				type: "answer",
				id,
				verb: call.verb,
				value: named(here, here.game.undo())
			};
		}
		case "redo": {
			const here = playing();
			return {
				type: "answer",
				id,
				verb: call.verb,
				value: named(here, here.game.redo())
			};
		}
		case "snapshot": {
			const here = playing();
			return {
				type: "answer",
				id,
				verb: call.verb,
				value: named(here, here.game.snapshot())
			};
		}
		case "inspect": return {
			type: "answer",
			id,
			verb: call.verb,
			value: playing().game.inspect(...call.args)
		};
		case "pgn": return {
			type: "answer",
			id,
			verb: call.verb,
			value: playing().game.pgn(...call.args)
		};
		case "line": return {
			type: "answer",
			id,
			verb: call.verb,
			value: playing().game.line(...call.args)
		};
		case "perft": return {
			type: "answer",
			id,
			verb: call.verb,
			value: playing().game.perft(...call.args)
		};
	}
}
/** The build, started once. Every call waits on it. */
const starting = start();
globalThis.addEventListener("message", ({ data }) => {
	starting.then((build) => {
		if (!build) {
			tell({
				type: "failed",
				id: data.id,
				message: "the build did not start"
			});
			return;
		}
		try {
			tell(answer(build, data));
		} catch (error) {
			tell({
				type: "failed",
				id: data.id,
				message: message(error)
			});
		}
	});
});
