// Type definitions for Skulpt
// Project: https://github.com/skulpt/skulpt

declare namespace Sk {
    // =========================================================================
    // Core Helper Types
    // =========================================================================

    export type Args<T extends pyObject[] = pyObject[]> = T;
    /** Alternating array of JS string keys and Python object values. */
    export type Kws = (string | pyObject)[];

    export type CompareOp = "Gt" | "GtE" | "Lt" | "LtE" | "Eq" | "NotEq";
    export type RichCompareOp = CompareOp | "Is" | "IsNot" | "In" | "NotIn";

    export type BinOp =
        | "Add"
        | "Sub"
        | "Mult"
        | "MatMult"
        | "Div"
        | "FloorDiv"
        | "Mod"
        | "DivMod"
        | "Pow"
        | "LShift"
        | "RShift"
        | "BitAnd"
        | "BitOr"
        | "BitXor";

    export type UnaryOp = "Not" | "USub" | "UAdd" | "Invert";

    export type Flags =
        | { OneArg: true }
        | { NoArgs: true }
        | { FastCall: true }
        | { FastCall: true; NoKwargs: true }
        | { MinArgs: number; MaxArgs?: number }
        | { NamedArgs: (null | string)[]; Defaults?: any[] }
        | Record<string, never>;

    export interface FutureFlags {
        print_function: boolean;
        division: boolean;
        absolute_import: boolean | null;
        unicode_literals: boolean;
        python3: boolean;
        class_repr: boolean;
        inherit_from_object: boolean;
        super_args: boolean;
        octal_number_literal: boolean;
        bankers_rounding: boolean;
        python_version: boolean;
        dunder_round: boolean;
        exceptions: boolean;
        no_long_type: boolean;
        ceil_floor_int: boolean;
        silent_octal_literal: boolean;
        [key: string]: boolean | null | undefined;
    }

    export type SuspensionHandler = (susp: Suspension) => Promise<any> | null | undefined;

    export interface SuspensionHandlers {
        [suspType: string]: SuspensionHandler | undefined;
    }

    export interface Signals {
        listeners: ((signal: string, data: any) => void)[];
        addEventListener(handler: (signal: string, data: any) => void): void;
        removeEventListener(handler: (signal: string, data: any) => void): void;
        signal(signal: string, data?: any): void;
    }

    export interface ConfigureOptions {
        output?: (text: string) => void;
        debugout?: (...args: any[]) => void;
        uncaughtException?: (err: unknown) => void;
        read?: (filename: string) => string | Suspension;
        nonreadopen?: boolean;
        fileopen?: (file: pyFile) => void;
        filewrite?: (file: pyFile, str: pyStr) => void;
        timeoutMsg?: () => string;
        sysargv?: string[];
        syspath?: string[];
        __future__?: FutureFlags;
        imageProxy?: string | ((url: string) => string);
        inputfun?: (prompt?: string) => string | Promise<string> | Suspension;
        inputfunTakesPrompt?: boolean;
        retainglobals?: boolean;
        retainGlobals?: boolean;
        debugging?: boolean;
        killableWhile?: boolean;
        killableFor?: boolean;
        signals?: boolean;
        breakpoints?: (
            filename: string,
            lineno: number,
            colno: number,
            globals: Record<string, pyObject>,
            locals: Record<string, pyObject>
        ) => boolean;
        setTimeout?: (func: () => void, delay: number) => void;
        execLimit?: number | null;
        yieldLimit?: number | null;
        suspensionHandlers?: SuspensionHandlers;
        [key: string]: any;
    }

    export interface CompiledModule {
        funcname: "$compiledmod";
        code: string;
        filename: string;
        packagePath?: string | false;
    }

    export interface BuildInfo {
        readonly version: string;
        readonly githash: string;
        readonly date: string;
    }

    // =========================================================================
    // Slot & Native Class Definition Types
    // =========================================================================

    export interface tpSlots<T> {
        tp$name: string;
        $r(this: T): pyStr;
        tp$hash: pyNoneType | ((this: T) => number);
        tp$call(this: T, args: Args, kws?: Kws): pyObject | pyType | Suspension;
        tp$str(this: T): pyStr;
        tp$getattr(this: T, attr: pyStr, canSuspend?: boolean): pyObject | Suspension | undefined;
        /** A value of `undefined` signals deleting an attribute. */
        tp$setattr(this: T, attr: pyStr, value: pyObject | undefined, canSuspend?: boolean): void;
        readonly tp$doc: string | null | pyNoneType;
        tp$richcompare(this: T, other: pyObject, op: CompareOp): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$eq(this: T, other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$ne(this: T, other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$ge(this: T, other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$le(this: T, other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$gt(this: T, other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$lt(this: T, other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        tp$iter(this: T): pyIterator;
        tp$iternext(this: T, canSuspend?: boolean): pyObject | Suspension | undefined;

        readonly tp$base: pyType | null;

        tp$descr_get(
            this: T,
            obj: pyObject | null,
            type: pyType | null,
            canSuspend?: boolean
        ): pyObject | void | Suspension;
        /** A value of `undefined` signals deleting. */
        tp$descr_set(this: T, obj: pyObject, value: pyObject | undefined, canSuspend?: boolean): void;

        tp$init(this: T, args: Args, kws?: Kws): void | Suspension;
        tp$new(this: T, args: Args, kws?: Kws): pyObject | Suspension;

        readonly tp$mro: pyType[];
        readonly tp$bases: pyType[];

        tp$as_number: boolean;
        tp$as_sequence_or_mapping: boolean;

        tp$finalize(this: T): void;
    }

    export interface numberSlots<T> {
        nb$add(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_add: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_add(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$subtract(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_subtract: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_subtract(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$multiply(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_multiply: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_multiply(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$remainder(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_remainder: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_remainder(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$divmod(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_divmod: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$power(this: T, other: pyObject, mod?: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_power: ((this: T, other: pyObject, mod?: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_power(this: T, other: pyObject): pyObject | pyNotImplementedType;

        nb$negative(this: T): pyObject;
        nb$positive(this: T): pyObject;
        nb$abs(this: T): pyObject;
        nb$bool(this: T): boolean;
        nb$invert(this: T): pyObject;

        nb$lshift(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_lshift: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_lshift(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$rshift(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_rshift: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_rshift(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$and(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_and: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_and(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$xor(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_xor: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_xor(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$or(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_or: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_or(this: T, other: pyObject): pyObject | pyNotImplementedType;

        nb$int(this: T): pyInt;
        nb$long(this: T): pyInt;
        nb$float(this: T): pyFloat;

        nb$floor_divide(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_floor_divide: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_floor_divide(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$divide(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_divide: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_divide(this: T, other: pyObject): pyObject | pyNotImplementedType;

        nb$index(this: T): number | bigint;

        nb$matrix_multiply(this: T, other: pyObject): pyObject | pyNotImplementedType;
        nb$reflected_matrix_multiply: ((this: T, other: pyObject) => pyObject | pyNotImplementedType) | null;
        nb$inplace_matrix_multiply(this: T, other: pyObject): pyObject | pyNotImplementedType;
    }

    export interface seqMapSlots<T> {
        mp$subscript(this: T, item: pyObject, canSuspend?: boolean): pyObject | Suspension;
        /** A value of `undefined` signals deleting an item. */
        mp$ass_subscript(this: T, item: pyObject, val: pyObject | undefined, canSuspend?: boolean): void;
        mp$length(this: T): number;
        sq$length(this: T, canSuspend?: boolean): number | Suspension;
        sq$concat(this: T, other: pyObject): pyObject;
        sq$inplace_concat(this: T, other: pyObject): pyObject;
        sq$repeat(this: T, other: pyObject): pyObject;
        sq$inplace_repeat(this: T, other: pyObject): pyObject;
        sq$contains(this: T, other: pyObject, canSuspend?: boolean): boolean | Suspension;
    }

    export interface AbstractMethodDef {
        $flags?: Flags;
        $doc?: string | null;
        $textsig?: string | null;
        $name?: string;
    }

    export interface MethDef<I extends pyObject = pyObject> extends AbstractMethodDef {
        $meth(this: I, ...args: any[]): pyObject | Suspension;
    }

    export interface ClassMethDef<T extends pyType = pyType> extends AbstractMethodDef {
        $meth(this: T, ...args: any[]): pyObject | Suspension;
    }

    export interface GetSetDef<I extends pyObject = pyObject> {
        $get?(this: I): pyObject | Suspension;
        /** A value of `undefined` signals deleting the attribute. Typed `: void` so callbacks returning `Suspension` or chained results are assignable. */
        $set?: (this: I, val: pyObject | undefined) => void;
        $doc?: string | null;
        $name?: string;
    }

    export interface WrapperDescriptorDef<I extends pyObject = pyObject> {
        $wrapper: (this: (...args: any[]) => any, self: I, args: Args, kws?: Kws) => pyObject | Suspension;
        $flags: Flags;
        $name?: string;
        $textsig?: string | null;
        $doc?: string | null;
    }

    export type SlotDefs<I> = numberSlots<I> & seqMapSlots<I> & tpSlots<I>;

    export interface NativeClassFlags {
        sk$unacceptableBase?: boolean;
        sk$solidBase?: boolean;
        [flag: string]: any;
    }

    // Because TypeScript infers the last overload of an interface, extending pyNewableType
    // places the general `new (...args: any[])` signature last. These helpers extract the
    // most specific construct signature's parameters and instance type first.
    type ConstructorOverloadParameters<T extends abstract new (...args: any) => any> = T extends {
        new (...args: infer A1): infer R1;
        new (...args: any): any;
        new (...args: any): any;
        new (...args: any): any;
    }
        ? R1 extends pyObject
            ? A1
            : T extends {
                  new (...args: infer A1): infer R1;
                  new (...args: any): any;
                  new (...args: any): any;
              }
              ? R1 extends pyObject
                  ? A1
                  : T extends {
                        new (...args: infer A1): infer R1;
                        new (...args: any): any;
                    }
                    ? R1 extends pyObject
                        ? A1
                        : T extends {
                              new (...args: infer A1): infer R1;
                          }
                          ? R1 extends pyObject
                              ? A1
                              : never
                          : never
                    : never
              : never
        : T extends {
              new (...args: infer A): any;
              new (...args: any): any;
              new (...args: any): any;
          }
          ? A
          : T extends {
                new (...args: infer A): any;
                new (...args: any): any;
            }
            ? A
            : T extends { new (...args: infer A): any }
              ? A
              : never;

    type InstanceOverloadType<T extends abstract new (...args: any) => any> = T extends {
        new (...args: any): infer R1;
        new (...args: any): any;
        new (...args: any): any;
        new (...args: any): any;
    }
        ? R1 extends pyObject
            ? R1
            : T extends {
                  new (...args: any): infer R1;
                  new (...args: any): any;
                  new (...args: any): any;
              }
              ? R1 extends pyObject
                  ? R1
                  : T extends {
                        new (...args: any): infer R1;
                        new (...args: any): any;
                    }
                    ? R1 extends pyObject
                        ? R1
                        : T extends {
                              new (...args: any): infer R1;
                          }
                          ? R1 extends pyObject
                              ? R1
                              : never
                          : never
                    : never
              : never
        : never;

    interface ConstructableType<I> {
        new (...args: any[]): I;
    }

    type ConstructorFn<I extends pyObject, T extends pyNewableType> = (
        this: I,
        ...args: T extends ConstructableType<I> ? ConstructorOverloadParameters<T> : []
    ) => I | void;

    export interface NativeClassDefn<I extends pyObject, T extends pyNewableType> {
        constructor: ConstructorFn<I, T>;
        slots?: Partial<SlotDefs<I>>;
        flags?: NativeClassFlags;
        methods?: { [key: string]: MethDef<I> };
        classmethods?: { [key: string]: ClassMethDef<T> };
        getsets?: { [key: string]: GetSetDef<I> };
        base?: pyType | null;
        meta?: pyType;
        proto?: Partial<I> & Record<string, any>;
    }

    export interface NativeIteratorDefn<I extends pyObject, T extends pyNewableType> extends NativeClassDefn<I, T> {
        iternext?: (this: I, canSuspend?: boolean) => pyObject | Suspension | undefined;
    }

    // =========================================================================
    // Suspension & Break Types
    // =========================================================================

    export interface PromiseSuspensionData<R = any> {
        type: "Sk.promise";
        promise: Promise<R>;
        result?: R;
        error?: any;
    }

    export interface Suspension<Data = unknown, Result = any> {
        $isSuspension: true;
        data: Data;
        child?: Suspension<any, any>;
        resume(): Result | Suspension<any, Result>;
        $blk?: number;
        $loc?: any;
        $gbl?: any;
        $tmps?: any;
        $exc?: any;
        $err?: any;
        $cell?: any;
        $filename?: string;
        $lineno?: number;
        $colno?: number;
        optional?: boolean;
    }

    export interface SuspensionConstructor {
        new <Data = any, Result = any>(
            resume?: (val?: any) => Result | Suspension<any, Result>,
            child?: Suspension<any, any>,
            data?: Data
        ): Suspension<Data, Result>;
    }

    export type UnwrapSuspension<T> = [Exclude<T, Suspension<any, any>>] extends [never]
        ? T extends Suspension<any, infer R>
            ? R
            : never
        : Exclude<T, Suspension<any, any>>;

    export interface Break<T = any> {
        readonly brValue: T;
    }

    export interface BreakConstructor {
        new <T = undefined>(brValue?: T): Break<T>;
        <T = undefined>(brValue?: T): Break<T>;
    }

    // =========================================================================
    // Python Object Model & Builtin Types
    // =========================================================================

    export interface pyObjectConstructor extends pyType<pyObject> {
        new (): pyObject;
    }

    export interface pyObject {
        readonly sk$object?: true;
        readonly ob$type: pyType;
        readonly tp$name: string;
        readonly tp$doc: string | null;

        readonly tp$mro: pyType[];
        readonly tp$bases: pyType[];
        readonly tp$base: pyType | null;

        tp$init<T extends pyObject>(this: T, args: Args, kws?: Kws): void | Suspension;
        tp$new<T extends pyObject>(this: T, args: Args, kws?: Kws): T | Suspension;
        $r(): pyStr;
        tp$str(): pyStr;
        tp$hash: (() => number) | pyNoneType;

        tp$getattr<R extends pyObject | undefined = pyObject | undefined>(attr: pyStr, canSuspend?: false): R;
        tp$getattr<R extends pyObject | undefined = pyObject | undefined>(
            attr: pyStr,
            canSuspend: true
        ): R | Suspension;
        tp$getattr<R extends pyObject | undefined = pyObject | undefined>(
            attr: pyStr,
            canSuspend?: boolean
        ): R | Suspension;

        tp$setattr(attr: pyStr, value: pyObject | undefined, canSuspend?: false): void;
        tp$setattr(attr: pyStr, value: pyObject | undefined, canSuspend: true): void | Suspension;
        tp$setattr(attr: pyStr, value: pyObject | undefined, canSuspend?: boolean): void | Suspension;

        tp$descr_get?<R = pyObject>(obj: pyObject | null, type: pyType | null, canSuspend?: false): R;
        tp$descr_get?<R = pyObject>(obj: pyObject | null, type: pyType | null, canSuspend: true): R | Suspension;
        tp$descr_get?<R = pyObject>(obj: pyObject | null, type: pyType | null, canSuspend?: boolean): R | Suspension;

        tp$descr_set?(obj: pyObject, value: pyObject | undefined, canSuspend?: false): void;
        tp$descr_set?(obj: pyObject, value: pyObject | undefined, canSuspend: true): void | Suspension;
        tp$descr_set?(obj: pyObject, value: pyObject | undefined, canSuspend?: boolean): void | Suspension;

        tp$call?(args: Args, kws?: Kws): any;
        tp$iter?(): pyIterator<any>;
        tp$iternext?(canSuspend?: boolean): any;
        mp$subscript?(item: any, canSuspend?: boolean): any;
        mp$ass_subscript?(item: any, val: any, canSuspend?: boolean): any;
        sq$length?(canSuspend?: false): number;
        sq$length?(canSuspend: true): number | Suspension;
        sq$length?(canSuspend?: boolean): number | Suspension;
        sq$contains?(other: any, canSuspend?: false): boolean;
        sq$contains?(other: any, canSuspend: true): boolean | Suspension;
        sq$contains?(other: any, canSuspend?: boolean): boolean | Suspension;

        /** Inherited from object.prototype (wrapper_descriptor or overridden method). */
        __init__: pyObject;
        __dict__?: pyObject;

        tp$richcompare?(other: pyObject, op: RichCompareOp): pyNotImplementedType | pyBool | pyObject | boolean;

        ob$eq(other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$ne(other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$ge(other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$le(other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$gt(other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;
        ob$lt(other: pyObject): pyNotImplementedType | pyBool | pyObject | boolean;

        sk$attrError(): string;
        toString(): string;
        hasOwnProperty(v: string | number | symbol): boolean;
        valueOf(): any;
    }

    export interface pyObjectWithDict extends pyObject {
        $d: pyDict;
    }

    export interface pyTypeConstructor extends pyType<pyType> {
        new <T extends pyObject>(obj: T): never;
        <T extends pyObject>(obj: T): pyType<T>;
    }

    export interface pyType<T extends pyObject = pyObject> extends pyObject, Function {
        readonly prototype: T;
        readonly sk$type: true;
        tp$call<S extends T = T>(args: Args, kws?: Kws): S | Suspension;
        $typeLookup<R = pyObject | undefined>(attr: pyStr): R;
        $isSubType(other: pyType): boolean;
    }

    export interface pyNewableType<T extends pyObject = pyObject> extends pyType<T> {
        new (...args: any[]): T;
    }

    export interface pyCallable<R = pyObject> extends pyObject {
        tp$call(args: Args, kws?: Kws): R;
    }

    export interface pyIterable<T = pyObject> extends pyObject {
        tp$iter(): pyIterator<T>;
    }

    export interface pyIterator<T = pyObject> extends pyIterable<T> {
        tp$iternext(canSuspend?: false): T | undefined;
        tp$iternext(canSuspend: true): T | Suspension | undefined;
        tp$iternext(canSuspend?: boolean): T | Suspension | undefined;
    }

    export interface pyIteratorFactoryType extends pyType<pyIterator> {
        new <T extends pyObject = pyObject>(
            iterFn: (canSuspend?: boolean) => T | Suspension | undefined,
            handlesOwnSuspensions?: boolean
        ): pyIterator<T>;
    }

    export interface pySuperConstructor extends pyType<pySuper> {
        new <I extends pyObject>(a: pyType<I>, b: I): pySuper;
        new (a: pyType, b: pyType): pySuper;
    }

    export interface pySuper extends pyObject {
        constructor: pySuperConstructor;
        readonly ob$type: pySuperConstructor;
    }

    export interface pyGetSetDescriptorConstructor extends pyType<pyGetSetDescriptor> {
        new <I extends pyObject>(t: pyType<I>, def: GetSetDef<I>): pyGetSetDescriptor;
    }

    export interface pyGetSetDescriptor extends pyObject {
        constructor: pyGetSetDescriptorConstructor;
        readonly ob$type: pyGetSetDescriptorConstructor;
        d$def: GetSetDef<any>;
        d$name: string;
        d$type: pyType;
    }

    export interface pyMethodDescriptorConstructor extends pyType<pyMethodDescriptor> {
        new <I extends pyObject>(t: pyType<I>, def: MethDef<I>): pyMethodDescriptor;
    }

    export interface pyMethodDescriptor extends pyObject {
        constructor: pyMethodDescriptorConstructor;
        readonly ob$type: pyMethodDescriptorConstructor;
        d$def: MethDef<any>;
        d$name: string;
        d$type: pyType;
    }

    export interface pyClassMethodDescriptorConstructor extends pyType<pyClassMethodDescriptor> {
        new <T extends pyType>(t: T, def: ClassMethDef<T>): pyClassMethodDescriptor;
    }

    export interface pyClassMethodDescriptor extends pyObject {
        constructor: pyClassMethodDescriptorConstructor;
        readonly ob$type: pyClassMethodDescriptorConstructor;
        d$def: ClassMethDef<any>;
        d$name: string;
        d$type: pyType;
    }

    export interface pyWrapperDescriptorConstructor extends pyType<pyWrapperDescriptor> {
        new <I extends pyObject>(t: pyType<I>, def: WrapperDescriptorDef<I>, wrapper: Function): pyWrapperDescriptor;
    }

    export interface pyWrapperDescriptor extends pyObject {
        constructor: pyWrapperDescriptorConstructor;
        readonly ob$type: pyWrapperDescriptorConstructor;
        d$wrapped: (...args: any[]) => any;
        d$def: WrapperDescriptorDef<any>;
        d$name: string;
        d$type: pyType;
    }

    export interface pyMethodWrapperConstructor extends pyType<pyMethodWrapper> {
        new (wrapperDescr: pyWrapperDescriptor, self: pyObject): pyMethodWrapper;
    }

    export interface pyMethodWrapper extends pyCallable {
        constructor: pyMethodWrapperConstructor;
        readonly ob$type: pyMethodWrapperConstructor;
        m$descr: pyWrapperDescriptor;
        m$self: pyObject;
        d$def: WrapperDescriptorDef<any>;
        d$name: string;
        d$type: pyType;
    }

    export interface pyStrConstructor extends pyType<pyStr> {
        new (s?: string | number | pyObject | null, stringLiteral?: boolean): pyStr;
        $empty: pyStr;
        $emptystr: pyStr;

        $utf8: pyStr;
        $ascii: pyStr;

        $default_factory: pyStr;
        $imag: pyStr;
        $real: pyStr;

        $abs: pyStr;
        $ann: pyStr;
        $bases: pyStr;
        $bytes: pyStr;
        $call: pyStr;
        $class: pyStr;
        $class_getitem: pyStr;
        $cmp: pyStr;
        $complex: pyStr;
        $contains: pyStr;
        $copy: pyStr;
        $dict: pyStr;
        $dir: pyStr;
        $doc: pyStr;
        $enter: pyStr;
        $eq: pyStr;
        $exit: pyStr;
        $index: pyStr;
        $init: pyStr;
        $initsubclass: pyStr;
        $int_: pyStr;
        $iter: pyStr;
        $file: pyStr;
        $float_: pyStr;
        $format: pyStr;
        $ge: pyStr;
        $getattr: pyStr;
        $getattribute: pyStr;
        $getitem: pyStr;
        $gt: pyStr;
        $instancecheck: pyStr;
        $keys: pyStr;
        $le: pyStr;
        $len: pyStr;
        $length_hint: pyStr;
        $loader: pyStr;
        $lt: pyStr;
        $missing: pyStr;
        $module: pyStr;
        $mro_entries: pyStr;
        $name: pyStr;
        $ne: pyStr;
        $new: pyStr;
        $next: pyStr;
        $path: pyStr;
        $prepare: pyStr;
        $qualname: pyStr;
        $repr: pyStr;
        $reversed: pyStr;
        $round: pyStr;
        $setattr: pyStr;
        $setitem: pyStr;
        $setname: pyStr;
        $slots: pyStr;
        $str: pyStr;
        $subclasscheck: pyStr;
        $trunc: pyStr;
        $write: pyStr;
    }

    export interface pyStr extends pyIterable<pyStr> {
        constructor: pyStrConstructor;
        readonly ob$type: pyStrConstructor;
        valueOf(): string;
        v: string;
        $mangled: string;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
        mp$subscript(item: pyObject): pyStr;
        /** @deprecated use toString() or .v */
        $jsstr(): string;
    }

    export interface pyBytesConstructor extends pyType<pyBytes> {
        new (b?: Uint8Array | number[] | string | number): pyBytes;
    }

    export interface pyBytes extends pyIterable<pyInt> {
        constructor: pyBytesConstructor;
        readonly ob$type: pyBytesConstructor;
        valueOf(): Uint8Array;
        v: Uint8Array;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
        mp$subscript(item: pyObject): pyObject;
        $jsstr(): string;
    }

    export interface pyNoneTypeConstructor extends pyType<pyNoneType> {
        new (): pyNoneType;
        none$: pyNoneType;
    }

    export interface pyNoneType extends pyObject {
        constructor: pyNoneTypeConstructor;
        readonly ob$type: pyNoneTypeConstructor;
        valueOf(): null;
    }

    export interface pyNotImplementedTypeConstructor extends pyType<pyNotImplementedType> {
        new (): pyNotImplementedType;
        NotImplemented$: pyNotImplementedType;
    }

    export interface pyNotImplementedType extends pyObject {
        constructor: pyNotImplementedTypeConstructor;
        readonly ob$type: pyNotImplementedTypeConstructor;
    }

    export interface pyEllipsisType extends pyObject {
        readonly v: "...";
    }

    export interface pyIntConstructor extends pyType<pyInt> {
        new (x?: number | bigint | string | pyObject): pyInt;
    }

    export interface pyInt extends pyObject {
        constructor: pyIntConstructor;
        readonly ob$type: pyIntConstructor;
        v: number | bigint;
        valueOf(): number | bigint | boolean;
    }

    export interface pyBoolConstructor extends pyType<pyBool> {
        new (obj?: any): pyBool;
        (obj?: any): pyBool;
        false$: pyBool;
        true$: pyBool;
    }

    export interface pyBool extends pyInt {
        constructor: pyBoolConstructor;
        readonly ob$type: pyBoolConstructor;
        valueOf(): boolean;
        v: 1 | 0;
    }

    export interface pyFloatConstructor extends pyType<pyFloat> {
        new (x?: number | string | pyObject): pyFloat;
    }

    export interface pyFloat extends pyObject {
        constructor: pyFloatConstructor;
        readonly ob$type: pyFloatConstructor;
        v: number;
        valueOf(): number;
    }

    export interface pyComplexConstructor extends pyType<pyComplex> {
        new (real: number, imag?: number): pyComplex;
    }

    export interface pyComplex extends pyObject {
        constructor: pyComplexConstructor;
        readonly ob$type: pyComplexConstructor;
        real: number;
        imag: number;
    }

    export interface pyDictConstructor extends pyType<pyDict> {
        new <K = pyObject, V = pyObject>(entries?: pyObject[]): pyDict<K, V>;
    }

    export interface pyDict<K = pyObject, V = pyObject> extends pyIterable<K> {
        constructor: pyDictConstructor;
        readonly ob$type: pyDictConstructor;
        tp$hash: pyNoneType;
        size: number;
        quick$lookup(key: pyStr): V | undefined;
        mp$lookup(key: K): V | undefined;
        mp$ass_subscript(key: K, val: V | undefined): void;
        mp$subscript(key: K): V;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
        nb$or<K2 = K, V2 = V>(other: pyDict<K2, V2>): pyDict<K | K2, V | V2>;
        nb$or(other: pyObject): pyObject;
        dict$setItem(key: K, val: V): void;
        dict$delItem(key: K): pyKeyError | undefined;
        dict$clear(): void;
        dict$copy(): pyDict<K, V>;
        pop$item(key: K): [K, V] | undefined;
        get$size(): number;
        $items(): [K, V][];
    }

    export interface pyMappingProxyConstructor extends pyType<pyMappingProxy> {
        new <K = pyObject, V = pyObject>(d?: Record<string, any> | pyDict<K, V>): pyMappingProxy<K, V>;
    }

    export interface pyMappingProxy<K = pyObject, V = pyObject> extends pyIterable<K> {
        constructor: pyMappingProxyConstructor;
        readonly ob$type: pyMappingProxyConstructor;
        tp$hash: pyNoneType;
        mapping: pyDict<K, V>;
        mp$subscript(key: K): V;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
    }

    type ElementType<T extends readonly unknown[]> = T extends readonly (infer E)[] ? E : never;

    export interface pyListConstructor extends pyType<pyList> {
        new <T extends pyObject = pyObject>(L?: T[]): pyList<T>;
    }

    // Accepts either an element type (`pyList<pyStr>`) or a tuple type (`pyList<[pyStr, pyInt]>`).
    export interface pyList<T extends pyObject | pyObject[] = pyObject>
        extends pyIterable<T extends pyObject[] ? ElementType<T> : T> {
        constructor: pyListConstructor;
        readonly ob$type: pyListConstructor;
        tp$hash: pyNoneType;
        valueOf(): T extends pyObject ? T[] : T;
        v: T extends pyObject ? T[] : T;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
        mp$subscript(item: pyObject): pyObject;
        mp$ass_subscript(item: pyObject, val: pyObject | undefined): void;
        [Symbol.iterator](): IterableIterator<T extends pyObject[] ? ElementType<T> : T>;
    }

    export interface pyTupleConstructor extends pyType<pyTuple> {
        new <T extends pyObject = pyObject>(L?: T[]): pyTuple<T>;
    }

    // Accepts either an element type (`pyTuple<pyStr>`) or a fixed tuple type (`pyTuple<[pyStr, pyInt]>`).
    export interface pyTuple<T extends pyObject | pyObject[] = pyObject>
        extends pyIterable<T extends pyObject[] ? ElementType<T> : T> {
        constructor: pyTupleConstructor;
        readonly ob$type: pyTupleConstructor;
        valueOf(): T extends pyObject ? T[] : T;
        v: T extends pyObject ? T[] : T;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
        mp$subscript(item: pyObject): pyObject;
        [Symbol.iterator](): IterableIterator<T extends pyObject[] ? ElementType<T> : T>;
    }

    export interface pySetConstructor extends pyType<pySet> {
        new <T extends pyObject = pyObject>(S?: pyIterable<T> | T[]): pySet<T>;
    }

    export interface pySet<T extends pyObject = pyObject> extends pyIterable<T> {
        constructor: pySetConstructor;
        readonly ob$type: pySetConstructor;
        tp$hash: pyNoneType;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
    }

    export interface pyFrozenSetConstructor extends pyType<pyFrozenSet> {
        new <T extends pyObject = pyObject>(S?: pyIterable<T> | T[]): pyFrozenSet<T>;
    }

    export interface pyFrozenSet<T extends pyObject = pyObject> extends pyIterable<T> {
        constructor: pyFrozenSetConstructor;
        readonly ob$type: pyFrozenSetConstructor;
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
    }

    export interface pySliceConstructor extends pyType<pySlice> {
        new (start?: any, stop?: any, step?: any): pySlice;
    }

    export interface pySlice extends pyObject {
        constructor: pySliceConstructor;
        readonly ob$type: pySliceConstructor;
        start: pyObject;
        stop: pyObject;
        step: pyObject;
    }

    export interface pyRangeConstructor extends pyType<pyRange> {
        new (start: number, stop: number, step: number, lst: pyInt[]): pyRange;
    }

    export interface pyRange extends pyIterable<pyInt> {
        constructor: pyRangeConstructor;
        readonly ob$type: pyRangeConstructor;
        start: number;
        stop: number;
        step: number;
        v: pyInt[];
        sq$length(): number;
        sq$contains(other: pyObject): boolean;
        mp$subscript(item: pyObject): pyObject;
    }

    export interface pyBuiltinFunctionOrMethodConstructor extends pyType<pyBuiltinFunctionOrMethod> {
        new (
            methodDef: {
                $meth(...args: any[]): pyObject | Suspension;
                $flags?: Flags;
                $doc?: string | null;
                $textsig?: string | null;
                $name?: string;
            },
            self?: pyObject | null,
            module?: string | pyStr | null
        ): pyBuiltinFunctionOrMethod;
    }

    export interface pyBuiltinFunctionOrMethod extends pyCallable {
        constructor: pyBuiltinFunctionOrMethodConstructor;
        readonly ob$type: pyBuiltinFunctionOrMethodConstructor;
    }

    export interface pyMethodConstructor extends pyType<pyMethod> {
        new (method: pyCallable<any>, self: pyObject): pyMethod;
    }

    export interface pyMethod extends pyCallable {
        constructor: pyMethodConstructor;
        readonly ob$type: pyMethodConstructor;
        im_func: pyCallable;
        im_self: pyObject;
    }

    export type FuncParameters<T extends Function> = T extends (...args: infer P) => any ? P : never;
    export type FuncReturnType<T extends Function> = T extends (...args: any) => infer R ? R : any;
    type PyFuncReturn = pyObject | Suspension;

    // Produces an explicit structural error if a `new Sk.builtin.func(fn)` callback forgets to return a Python object or Suspension.
    type EnforcePyCallableReturn<T extends Function> = FuncReturnType<T> extends PyFuncReturn
        ? T
        : T & {
              __pyFuncReturnTypeError__: "pyFunc callable must return pyObject | Suspension";
              __pyFuncActualReturnType__: FuncReturnType<T>;
          };

    export interface pyFuncConstructor extends pyType<pyFunc> {
        new <T extends Function>(
            callable: EnforcePyCallableReturn<T>,
            globals?: Record<string, pyObject>,
            closure?: Record<string, any>,
            closure2?: Record<string, any>
        ): pyFunc<FuncReturnType<T>>;
    }

    export interface pyFunc<R = pyObject> extends pyCallable<R> {
        constructor: pyFuncConstructor;
        readonly ob$type: pyFuncConstructor;
        func_code: Function & {
            co_name?: pyStr;
            co_qualname?: pyStr;
            co_varnames?: string[];
            co_argcount?: number;
            co_kwonlyargcount?: number;
            co_varargs?: number | boolean;
            co_kwargs?: number | boolean;
            co_fastcall?: number | boolean;
            $defaults?: pyObject[];
            $kwdefs?: pyObject[];
            co_docstring?: pyStr;
        };
        func_globals: Record<string, pyObject> | null;
        func_closure?: Record<string, any>;
        $name: pyStr;
        $qualname: pyStr;
    }

    export interface pyCellConstructor extends pyType<pyCell> {
        new (closure: Record<string, pyObject | undefined>): pyCell;
    }

    export interface pyCell extends pyObject {
        constructor: pyCellConstructor;
        readonly ob$type: pyCellConstructor;
        $closure: Record<string, pyObject | undefined>;
    }

    export interface pyGeneratorConstructor extends pyType<pyGenerator> {
        new (name?: string | pyStr, qualname?: string | pyStr): pyGenerator;
    }

    export interface pyGenerator<T = pyObject> extends pyIterator<T> {
        constructor: pyGeneratorConstructor;
        readonly ob$type: pyGeneratorConstructor;
        gi$ret: pyObject | null;
        gi$running: boolean;
        gi$started: boolean;
    }

    export interface pyFileConstructor extends pyType<pyFile> {
        new (name: pyStr, mode?: pyStr, buffering?: pyInt): pyFile;
    }

    export interface pyFile extends pyObject {
        constructor: pyFileConstructor;
        readonly ob$type: pyFileConstructor;
        name: string;
        mode: pyStr;
        closed: boolean;
    }

    export interface pyModuleConstructor extends pyType<pyModule> {
        new (): pyModule;
    }

    export interface pyModule extends pyObject {
        constructor: pyModuleConstructor;
        readonly ob$type: pyModuleConstructor;
        $d: { [attr: string]: pyObject };
        $js?: string;
        init$dict(name: pyStr, doc: pyStr | pyNoneType): void;
    }

    export interface pyClassMethodConstructor extends pyType<pyClassMethod> {
        new (callable: pyCallable<any>): pyClassMethod;
    }

    export interface pyClassMethod extends pyObject {
        constructor: pyClassMethodConstructor;
        readonly ob$type: pyClassMethodConstructor;
    }

    export interface pyStaticMethodConstructor extends pyType<pyStaticMethod> {
        new (callable: pyCallable<any>): pyStaticMethod;
    }

    export interface pyStaticMethod extends pyObject {
        constructor: pyStaticMethodConstructor;
        readonly ob$type: pyStaticMethodConstructor;
    }

    export interface pyPropertyConstructor extends pyType<pyProperty> {
        new (
            fget?: pyCallable<pyObject | Suspension>,
            fset?: pyCallable<pyObject | Suspension>,
            fdel?: pyCallable<pyObject | Suspension>,
            doc?: pyStr
        ): pyProperty;
    }

    export interface pyProperty extends pyObject {
        constructor: pyPropertyConstructor;
        readonly ob$type: pyPropertyConstructor;
    }

    export interface pyGenericAliasConstructor extends pyType<pyGenericAlias> {
        new (origin: pyObject, args: pyObject | pyTuple): pyGenericAlias;
    }

    export interface pyGenericAlias extends pyObject {
        constructor: pyGenericAliasConstructor;
        readonly ob$type: pyGenericAliasConstructor;
        $origin: pyObject;
        $args: pyTuple;
    }

    export interface pyProxy<T = any> extends pyObject {
        js$wrapped: T;
    }

    export interface pyUnionTypeConstructor extends pyType<pyUnionType> {
        new (args: pyObject[]): pyUnionType;
    }

    export interface pyUnionType extends pyObject {
        constructor: pyUnionTypeConstructor;
        readonly ob$type: pyUnionTypeConstructor;
        $args: pyTuple;
    }

    export interface pyEnumerateConstructor extends pyType<pyIterator<pyTuple>> {
        new (iterable: pyIterable, start?: pyInt): pyIterator<pyTuple>;
    }

    export interface pyFilterConstructor extends pyType<pyIterator> {
        new (func: pyCallable | pyNoneType, iterable: pyIterable): pyIterator;
    }

    export interface pyMapConstructor extends pyType<pyIterator> {
        new (func: pyCallable, ...iterables: pyIterable[]): pyIterator;
    }

    export interface pyReversedConstructor extends pyType<pyIterator> {
        new (seq: pyObject): pyIterator;
    }

    export interface pyZipConstructor extends pyType<pyIterator<pyTuple>> {
        new (...iterables: pyIterable[]): pyIterator<pyTuple>;
    }

    // =========================================================================
    // Builtin Exception Types
    // =========================================================================

    export interface TracebackFrame {
        filename: string;
        lineno: number;
        colno?: number;
    }

    export interface pyBaseExceptionConstructor extends pyType<pyBaseException> {
        new (msg?: string | pyObject, ...tb: any[]): pyBaseException;
    }

    export interface pyBaseException extends pyObject {
        constructor: pyBaseExceptionConstructor;
        readonly ob$type: pyBaseExceptionConstructor;
        args: pyTuple;
        traceback: TracebackFrame[];
        $cause: pyBaseException | pyNoneType | null;
        $context: pyBaseException | pyNoneType | null;
        $suppressContext: boolean;
        $d: pyDict;
    }

    export interface pySystemExitConstructor extends pyType<pySystemExit> {
        new (msg?: string | pyObject, ...tb: any[]): pySystemExit;
    }
    export interface pySystemExit extends pyBaseException {
        constructor: pySystemExitConstructor;
        readonly ob$type: pySystemExitConstructor;
    }

    export interface pyKeyboardInterruptConstructor extends pyType<pyKeyboardInterrupt> {
        new (msg?: string | pyObject, ...tb: any[]): pyKeyboardInterrupt;
    }
    export interface pyKeyboardInterrupt extends pyBaseException {
        constructor: pyKeyboardInterruptConstructor;
        readonly ob$type: pyKeyboardInterruptConstructor;
    }

    export interface pyGeneratorExitConstructor extends pyType<pyGeneratorExit> {
        new (msg?: string | pyObject, ...tb: any[]): pyGeneratorExit;
    }
    export interface pyGeneratorExit extends pyBaseException {
        constructor: pyGeneratorExitConstructor;
        readonly ob$type: pyGeneratorExitConstructor;
    }

    export interface pyExceptionConstructor extends pyType<pyException> {
        new (msg?: string | pyObject, ...tb: any[]): pyException;
    }
    export interface pyException extends pyBaseException {
        constructor: pyExceptionConstructor;
        readonly ob$type: pyExceptionConstructor;
    }

    export interface pyStopIterationConstructor extends pyType<pyStopIteration> {
        new (msg?: string | pyObject, ...tb: any[]): pyStopIteration;
    }
    export interface pyStopIteration extends pyException {
        constructor: pyStopIterationConstructor;
        readonly ob$type: pyStopIterationConstructor;
        $value?: pyObject;
    }

    export interface pyStopAsyncIterationConstructor extends pyType<pyStopAsyncIteration> {
        new (msg?: string | pyObject, ...tb: any[]): pyStopAsyncIteration;
    }
    export interface pyStopAsyncIteration extends pyException {
        constructor: pyStopAsyncIterationConstructor;
        readonly ob$type: pyStopAsyncIterationConstructor;
    }

    export interface pyArithmeticErrorConstructor extends pyType<pyArithmeticError> {
        new (msg?: string | pyObject, ...tb: any[]): pyArithmeticError;
    }
    export interface pyArithmeticError extends pyException {
        constructor: pyArithmeticErrorConstructor;
        readonly ob$type: pyArithmeticErrorConstructor;
    }

    export interface pyFloatingPointErrorConstructor extends pyType<pyFloatingPointError> {
        new (msg?: string | pyObject, ...tb: any[]): pyFloatingPointError;
    }
    export interface pyFloatingPointError extends pyArithmeticError {
        constructor: pyFloatingPointErrorConstructor;
        readonly ob$type: pyFloatingPointErrorConstructor;
    }

    export interface pyOverflowErrorConstructor extends pyType<pyOverflowError> {
        new (msg?: string | pyObject, ...tb: any[]): pyOverflowError;
    }
    export interface pyOverflowError extends pyArithmeticError {
        constructor: pyOverflowErrorConstructor;
        readonly ob$type: pyOverflowErrorConstructor;
    }

    export interface pyZeroDivisionErrorConstructor extends pyType<pyZeroDivisionError> {
        new (msg?: string | pyObject, ...tb: any[]): pyZeroDivisionError;
    }
    export interface pyZeroDivisionError extends pyArithmeticError {
        constructor: pyZeroDivisionErrorConstructor;
        readonly ob$type: pyZeroDivisionErrorConstructor;
    }

    export interface pyAssertionErrorConstructor extends pyType<pyAssertionError> {
        new (msg?: string | pyObject, ...tb: any[]): pyAssertionError;
    }
    export interface pyAssertionError extends pyException {
        constructor: pyAssertionErrorConstructor;
        readonly ob$type: pyAssertionErrorConstructor;
    }

    export interface pyAttributeErrorConstructor extends pyType<pyAttributeError> {
        new (msg?: string | pyObject, ...tb: any[]): pyAttributeError;
    }
    export interface pyAttributeError extends pyException {
        constructor: pyAttributeErrorConstructor;
        readonly ob$type: pyAttributeErrorConstructor;
    }

    export interface pyBufferErrorConstructor extends pyType<pyBufferError> {
        new (msg?: string | pyObject, ...tb: any[]): pyBufferError;
    }
    export interface pyBufferError extends pyException {
        constructor: pyBufferErrorConstructor;
        readonly ob$type: pyBufferErrorConstructor;
    }

    export interface pyEOFErrorConstructor extends pyType<pyEOFError> {
        new (msg?: string | pyObject, ...tb: any[]): pyEOFError;
    }
    export interface pyEOFError extends pyException {
        constructor: pyEOFErrorConstructor;
        readonly ob$type: pyEOFErrorConstructor;
    }

    export interface pyImportErrorConstructor extends pyType<pyImportError> {
        new (msg?: string | pyObject, ...tb: any[]): pyImportError;
    }
    export interface pyImportError extends pyException {
        constructor: pyImportErrorConstructor;
        readonly ob$type: pyImportErrorConstructor;
        $msg?: pyObject;
        $name?: pyObject;
        $path?: pyObject;
    }

    export interface pyModuleNotFoundErrorConstructor extends pyType<pyModuleNotFoundError> {
        new (msg?: string | pyObject, ...tb: any[]): pyModuleNotFoundError;
    }
    export interface pyModuleNotFoundError extends pyImportError {
        constructor: pyModuleNotFoundErrorConstructor;
        readonly ob$type: pyModuleNotFoundErrorConstructor;
    }

    export interface pyLookupErrorConstructor extends pyType<pyLookupError> {
        new (msg?: string | pyObject, ...tb: any[]): pyLookupError;
    }
    export interface pyLookupError extends pyException {
        constructor: pyLookupErrorConstructor;
        readonly ob$type: pyLookupErrorConstructor;
    }

    export interface pyIndexErrorConstructor extends pyType<pyIndexError> {
        new (msg?: string | pyObject, ...tb: any[]): pyIndexError;
    }
    export interface pyIndexError extends pyLookupError {
        constructor: pyIndexErrorConstructor;
        readonly ob$type: pyIndexErrorConstructor;
    }

    export interface pyKeyErrorConstructor extends pyType<pyKeyError> {
        new (msg?: string | pyObject, ...tb: any[]): pyKeyError;
    }
    export interface pyKeyError extends pyLookupError {
        constructor: pyKeyErrorConstructor;
        readonly ob$type: pyKeyErrorConstructor;
    }

    export interface pyMemoryErrorConstructor extends pyType<pyMemoryError> {
        new (msg?: string | pyObject, ...tb: any[]): pyMemoryError;
    }
    export interface pyMemoryError extends pyException {
        constructor: pyMemoryErrorConstructor;
        readonly ob$type: pyMemoryErrorConstructor;
    }

    export interface pyNameErrorConstructor extends pyType<pyNameError> {
        new (msg?: string | pyObject, ...tb: any[]): pyNameError;
    }
    export interface pyNameError extends pyException {
        constructor: pyNameErrorConstructor;
        readonly ob$type: pyNameErrorConstructor;
    }

    export interface pyUnboundLocalErrorConstructor extends pyType<pyUnboundLocalError> {
        new (msg?: string | pyObject, ...tb: any[]): pyUnboundLocalError;
    }
    export interface pyUnboundLocalError extends pyNameError {
        constructor: pyUnboundLocalErrorConstructor;
        readonly ob$type: pyUnboundLocalErrorConstructor;
    }

    export interface pyOSErrorConstructor extends pyType<pyOSError> {
        new (msg?: string | pyObject, ...tb: any[]): pyOSError;
    }
    export interface pyOSError extends pyException {
        constructor: pyOSErrorConstructor;
        readonly ob$type: pyOSErrorConstructor;
    }

    export interface pyFileNotFoundErrorConstructor extends pyType<pyFileNotFoundError> {
        new (msg?: string | pyObject, ...tb: any[]): pyFileNotFoundError;
    }
    export interface pyFileNotFoundError extends pyOSError {
        constructor: pyFileNotFoundErrorConstructor;
        readonly ob$type: pyFileNotFoundErrorConstructor;
    }

    export interface pyTimeoutErrorConstructor extends pyType<pyTimeoutError> {
        new (msg?: string | pyObject, ...tb: any[]): pyTimeoutError;
    }
    export interface pyTimeoutError extends pyOSError {
        constructor: pyTimeoutErrorConstructor;
        readonly ob$type: pyTimeoutErrorConstructor;
    }

    export interface pyReferenceErrorConstructor extends pyType<pyReferenceError> {
        new (msg?: string | pyObject, ...tb: any[]): pyReferenceError;
    }
    export interface pyReferenceError extends pyException {
        constructor: pyReferenceErrorConstructor;
        readonly ob$type: pyReferenceErrorConstructor;
    }

    export interface pyRuntimeErrorConstructor extends pyType<pyRuntimeError> {
        new (msg?: string | pyObject, ...tb: any[]): pyRuntimeError;
    }
    export interface pyRuntimeError extends pyException {
        constructor: pyRuntimeErrorConstructor;
        readonly ob$type: pyRuntimeErrorConstructor;
    }

    export interface pyNotImplementedErrorConstructor extends pyType<pyNotImplementedError> {
        new (msg?: string | pyObject, ...tb: any[]): pyNotImplementedError;
    }
    export interface pyNotImplementedError extends pyRuntimeError {
        constructor: pyNotImplementedErrorConstructor;
        readonly ob$type: pyNotImplementedErrorConstructor;
    }

    export interface pyRecursionErrorConstructor extends pyType<pyRecursionError> {
        new (msg?: string | pyObject, ...tb: any[]): pyRecursionError;
    }
    export interface pyRecursionError extends pyRuntimeError {
        constructor: pyRecursionErrorConstructor;
        readonly ob$type: pyRecursionErrorConstructor;
    }

    export interface pySyntaxErrorConstructor extends pyType<pySyntaxError> {
        new (msg?: string | pyObject, ...tb: any[]): pySyntaxError;
    }
    export interface pySyntaxError extends pyException {
        constructor: pySyntaxErrorConstructor;
        readonly ob$type: pySyntaxErrorConstructor;
        $msg?: pyObject;
        $filename?: pyObject;
        $lineno?: pyObject;
        $offset?: pyObject;
        $text?: pyObject;
    }

    export interface pyIndentationErrorConstructor extends pyType<pyIndentationError> {
        new (msg?: string | pyObject, ...tb: any[]): pyIndentationError;
    }
    export interface pyIndentationError extends pySyntaxError {
        constructor: pyIndentationErrorConstructor;
        readonly ob$type: pyIndentationErrorConstructor;
    }

    export interface pyTabErrorConstructor extends pyType<pyTabError> {
        new (msg?: string | pyObject, ...tb: any[]): pyTabError;
    }
    export interface pyTabError extends pyIndentationError {
        constructor: pyTabErrorConstructor;
        readonly ob$type: pyTabErrorConstructor;
    }

    export interface pySystemErrorConstructor extends pyType<pySystemError> {
        new (msg?: string | pyObject, ...tb: any[]): pySystemError;
    }
    export interface pySystemError extends pyException {
        constructor: pySystemErrorConstructor;
        readonly ob$type: pySystemErrorConstructor;
    }

    export interface pyTypeErrorConstructor extends pyType<pyTypeError> {
        new (msg?: string | pyObject, ...tb: any[]): pyTypeError;
    }
    export interface pyTypeError extends pyException {
        constructor: pyTypeErrorConstructor;
        readonly ob$type: pyTypeErrorConstructor;
    }

    export interface pyValueErrorConstructor extends pyType<pyValueError> {
        new (msg?: string | pyObject, ...tb: any[]): pyValueError;
    }
    export interface pyValueError extends pyException {
        constructor: pyValueErrorConstructor;
        readonly ob$type: pyValueErrorConstructor;
    }

    export interface pyUnicodeErrorConstructor extends pyType<pyUnicodeError> {
        new (msg?: string | pyObject, ...tb: any[]): pyUnicodeError;
    }
    export interface pyUnicodeError extends pyValueError {
        constructor: pyUnicodeErrorConstructor;
        readonly ob$type: pyUnicodeErrorConstructor;
    }

    export interface pyUnicodeDecodeErrorConstructor extends pyType<pyUnicodeDecodeError> {
        new (msg?: string | pyObject, ...tb: any[]): pyUnicodeDecodeError;
    }
    export interface pyUnicodeDecodeError extends pyUnicodeError {
        constructor: pyUnicodeDecodeErrorConstructor;
        readonly ob$type: pyUnicodeDecodeErrorConstructor;
    }

    export interface pyUnicodeEncodeErrorConstructor extends pyType<pyUnicodeEncodeError> {
        new (msg?: string | pyObject, ...tb: any[]): pyUnicodeEncodeError;
    }
    export interface pyUnicodeEncodeError extends pyUnicodeError {
        constructor: pyUnicodeEncodeErrorConstructor;
        readonly ob$type: pyUnicodeEncodeErrorConstructor;
    }

    export interface pySuspensionErrorConstructor extends pyType<pySuspensionError> {
        new (msg?: string | pyObject, ...tb: any[]): pySuspensionError;
    }
    export interface pySuspensionError extends pyException {
        constructor: pySuspensionErrorConstructor;
        readonly ob$type: pySuspensionErrorConstructor;
    }

    export interface pyExternalErrorConstructor extends pyType<pyExternalError> {
        new (nativeError: unknown, ...args: any[]): pyExternalError;
    }
    export interface pyExternalError extends pyException {
        constructor: pyExternalErrorConstructor;
        readonly ob$type: pyExternalErrorConstructor;
        nativeError: any;
    }

    // =========================================================================
    // FFI Hook Types
    // =========================================================================

    export interface ToPyHooks {
        funcHook?: (fn: Function) => pyObject;
        arrayHook?: (arr: any[]) => pyObject;
        dictHook?: (obj: Record<string, any>) => pyObject;
        setHook?: (set: Set<any>) => pyObject;
        mapHook?: (map: Map<any, any>) => pyObject;
        proxyHook?: (obj: any) => pyObject;
        unhandledHook?: (obj: any) => pyObject;
    }

    export interface ToJsHooks {
        stringHook?: (val: string) => any;
        numberHook?: (num: number, obj: any) => any;
        bigintHook?: (val: bigint, obj: any) => any;
        arrayHook?: (arr: any[], obj: any) => any;
        dictHook?: (dict: pyDict) => any;
        setHook?: (set: pySet) => any;
        objectHook?: (val: any, obj: any) => any;
        funcHook?: (fn: Function, obj: any) => any;
        unhandledHook?: (obj: pyObject) => any;
    }

    export interface ProxyFlags {
        bound?: any;
        name?: string;
    }

    // =========================================================================
    // Sk.builtin
    // =========================================================================

    export namespace builtin {
        export type bool = pyBool;
        export const bool: pyBoolConstructor;
        export type bytes = pyBytes;
        export const bytes: pyBytesConstructor;
        export type complex = pyComplex;
        export const complex: pyComplexConstructor;
        export type dict<K = pyObject, V = pyObject> = pyDict<K, V>;
        export const dict: pyDictConstructor;
        export type float_ = pyFloat;
        export const float_: pyFloatConstructor;
        export type frozenset<T extends pyObject = pyObject> = pyFrozenSet<T>;
        export const frozenset: pyFrozenSetConstructor;
        export type func<R = pyObject> = pyFunc<R>;
        export const func: pyFuncConstructor;
        export type cell = pyCell;
        export const cell: pyCellConstructor;
        export type generator<T = pyObject> = pyGenerator<T>;
        export const generator: pyGeneratorConstructor;
        export type file = pyFile;
        export const file: pyFileConstructor;
        export type int_ = pyInt;
        export const int_: pyIntConstructor;
        export type lng = pyInt;
        export const lng: pyIntConstructor;
        export type list<T extends pyObject | pyObject[] = pyObject> = pyList<T>;
        export const list: pyListConstructor;
        export type none = pyNoneType;
        export const none: pyNoneTypeConstructor;
        export type mappingproxy<K = pyObject, V = pyObject> = pyMappingProxy<K, V>;
        export const mappingproxy: pyMappingProxyConstructor;
        export type module = pyModule;
        export const module: pyModuleConstructor;
        // 'object' is a reserved TypeScript type keyword (TS2457); use Sk.pyObject for the type.
        export const object: pyObjectConstructor;
        export type range_ = pyRange;
        export const range_: pyRangeConstructor;
        export type set<T extends pyObject = pyObject> = pySet<T>;
        export const set: pySetConstructor;
        export type slice = pySlice;
        export const slice: pySliceConstructor;
        export type sk_method = pyBuiltinFunctionOrMethod;
        export const sk_method: pyBuiltinFunctionOrMethodConstructor;
        export type method = pyMethod;
        export const method: pyMethodConstructor;
        export type str = pyStr;
        export const str: pyStrConstructor;
        export type tuple<T extends pyObject | pyObject[] = pyObject> = pyTuple<T>;
        export const tuple: pyTupleConstructor;
        export type type<T extends pyObject = pyObject> = pyType<T>;
        export const type: pyTypeConstructor;
        export type super_ = pySuper;
        export const super_: pySuperConstructor;
        export type NotImplemented = pyNotImplementedType;
        export const NotImplemented: pyNotImplementedTypeConstructor;
        export const Ellipsis: pyEllipsisType;

        export type GenericAlias = pyGenericAlias;
        export const GenericAlias: pyGenericAliasConstructor;
        export type UnionType = pyUnionType;
        export const UnionType: pyUnionTypeConstructor;

        export const enumerate: pyEnumerateConstructor;
        export const filter_: pyFilterConstructor;
        export const map_: pyMapConstructor;
        export const reversed: pyReversedConstructor;
        export const zip_: pyZipConstructor;

        export type getset_descriptor = pyGetSetDescriptor;
        export const getset_descriptor: pyGetSetDescriptorConstructor;
        export type method_descriptor = pyMethodDescriptor;
        export const method_descriptor: pyMethodDescriptorConstructor;
        export type classmethod_descriptor = pyClassMethodDescriptor;
        export const classmethod_descriptor: pyClassMethodDescriptorConstructor;
        export type wrapper_descriptor = pyWrapperDescriptor;
        export const wrapper_descriptor: pyWrapperDescriptorConstructor;
        export type method_wrapper = pyMethodWrapper;
        export const method_wrapper: pyMethodWrapperConstructor;

        export type classmethod = pyClassMethod;
        export const classmethod: pyClassMethodConstructor;
        export type staticmethod = pyStaticMethod;
        export const staticmethod: pyStaticMethodConstructor;
        export type property = pyProperty;
        export const property: pyPropertyConstructor;

        export type BaseException = pyBaseException;
        export const BaseException: pyBaseExceptionConstructor;
        export type SystemExit = pySystemExit;
        export const SystemExit: pySystemExitConstructor;
        export type KeyboardInterrupt = pyKeyboardInterrupt;
        export const KeyboardInterrupt: pyKeyboardInterruptConstructor;
        export type GeneratorExit = pyGeneratorExit;
        export const GeneratorExit: pyGeneratorExitConstructor;
        export type Exception = pyException;
        export const Exception: pyExceptionConstructor;
        export type StopIteration = pyStopIteration;
        export const StopIteration: pyStopIterationConstructor;
        export type StopAsyncIteration = pyStopAsyncIteration;
        export const StopAsyncIteration: pyStopAsyncIterationConstructor;
        export type ArithmeticError = pyArithmeticError;
        export const ArithmeticError: pyArithmeticErrorConstructor;
        export type FloatingPointError = pyFloatingPointError;
        export const FloatingPointError: pyFloatingPointErrorConstructor;
        export type OverflowError = pyOverflowError;
        export const OverflowError: pyOverflowErrorConstructor;
        export type ZeroDivisionError = pyZeroDivisionError;
        export const ZeroDivisionError: pyZeroDivisionErrorConstructor;
        export type AssertionError = pyAssertionError;
        export const AssertionError: pyAssertionErrorConstructor;
        export type AttributeError = pyAttributeError;
        export const AttributeError: pyAttributeErrorConstructor;
        export type BufferError = pyBufferError;
        export const BufferError: pyBufferErrorConstructor;
        export type EOFError = pyEOFError;
        export const EOFError: pyEOFErrorConstructor;
        export type ImportError = pyImportError;
        export const ImportError: pyImportErrorConstructor;
        export type ModuleNotFoundError = pyModuleNotFoundError;
        export const ModuleNotFoundError: pyModuleNotFoundErrorConstructor;
        export type LookupError = pyLookupError;
        export const LookupError: pyLookupErrorConstructor;
        export type IndexError = pyIndexError;
        export const IndexError: pyIndexErrorConstructor;
        export type KeyError = pyKeyError;
        export const KeyError: pyKeyErrorConstructor;
        export type MemoryError = pyMemoryError;
        export const MemoryError: pyMemoryErrorConstructor;
        export type NameError = pyNameError;
        export const NameError: pyNameErrorConstructor;
        export type UnboundLocalError = pyUnboundLocalError;
        export const UnboundLocalError: pyUnboundLocalErrorConstructor;
        export type OSError = pyOSError;
        export const OSError: pyOSErrorConstructor;
        export type IOError = pyOSError;
        export const IOError: pyOSErrorConstructor;
        export type FileNotFoundError = pyFileNotFoundError;
        export const FileNotFoundError: pyFileNotFoundErrorConstructor;
        export type TimeoutError = pyTimeoutError;
        export const TimeoutError: pyTimeoutErrorConstructor;
        export type ReferenceError = pyReferenceError;
        export const ReferenceError: pyReferenceErrorConstructor;
        export type RuntimeError = pyRuntimeError;
        export const RuntimeError: pyRuntimeErrorConstructor;
        export type NotImplementedError = pyNotImplementedError;
        export const NotImplementedError: pyNotImplementedErrorConstructor;
        export type RecursionError = pyRecursionError;
        export const RecursionError: pyRecursionErrorConstructor;
        export type SyntaxError = pySyntaxError;
        export const SyntaxError: pySyntaxErrorConstructor;
        export type IndentationError = pyIndentationError;
        export const IndentationError: pyIndentationErrorConstructor;
        export type TabError = pyTabError;
        export const TabError: pyTabErrorConstructor;
        export type SystemError = pySystemError;
        export const SystemError: pySystemErrorConstructor;
        export type TypeError = pyTypeError;
        export const TypeError: pyTypeErrorConstructor;
        export type ValueError = pyValueError;
        export const ValueError: pyValueErrorConstructor;
        export type UnicodeError = pyUnicodeError;
        export const UnicodeError: pyUnicodeErrorConstructor;
        export type UnicodeDecodeError = pyUnicodeDecodeError;
        export const UnicodeDecodeError: pyUnicodeDecodeErrorConstructor;
        export type UnicodeEncodeError = pyUnicodeEncodeError;
        export const UnicodeEncodeError: pyUnicodeEncodeErrorConstructor;

        export type SuspensionError = pySuspensionError;
        export const SuspensionError: pySuspensionErrorConstructor;
        export type ExternalError = pyExternalError;
        export const ExternalError: pyExternalErrorConstructor;

        export function checkCallable(obj: any): obj is pyCallable;
        export function checkFunction(obj: any): obj is pyCallable;
        export function checkNone(obj: any): obj is pyNoneType;
        export function checkString(obj: any): obj is pyStr;
        export function checkIterable(obj: any): obj is pyIterable;
        export function checkSequence(obj: any): obj is pyObject;
        export function checkNumber(obj: any): obj is pyFloat | pyInt | number;
        export function checkRealNumber(obj: any): obj is pyObject;
        export function checkComplex(obj: any): obj is pyComplex;
        export function checkInt(obj: any): obj is pyInt | number;
        export function checkFloat(obj: any): obj is pyFloat;
        export function checkBytes(obj: any): obj is pyBytes;
        export function checkClass(obj: any): obj is pyType;
        export function checkExceptionClass(obj: any): obj is pyType<pyBaseException>;
        export function checkBool(obj: any): obj is pyBool;
        export function checkDataDescr(obj: any): obj is pyObject;
        export function checkAnySet(obj: any): obj is pySet | pyFrozenSet;
        export function checkMapping(obj: any): obj is pyObject & { mp$subscript(item: any, canSuspend?: boolean): any };

        export function asnum$(obj: pyFloat | number): number;
        export function asnum$(obj: pyInt): number | string;
        export function asnum$(obj: pyFloat | pyInt | number): number | string;
        export function asnum$(obj: pyNoneType | null): null;
        export function asnum$(obj: any): any;
        export function assk$(a: number): pyInt | pyFloat;
        export function asnum$nofloat(a: any): string | null | undefined;

        export function pyCheckArgs(
            fnName: string,
            args: { readonly length: number },
            minargs: number,
            maxargs?: number,
            kwargs?: boolean,
            free?: boolean
        ): void;
        export function pyCheckArgsLen(
            fnName: string,
            nargs: number,
            minargs: number,
            maxargs?: number,
            kwargs?: boolean,
            free?: boolean
        ): void;
        export function pyCheckType(fnName: string, excTypeName: string, check: boolean): void;

        export function round(num: pyObject, ndigits?: pyObject): pyObject;
        export function len(o: pyObject): pyInt | Suspension;
        export function min(args: Args, kws?: Kws): pyObject | Suspension;
        export function max(args: Args, kws?: Kws): pyObject | Suspension;

        export function any(iter: pyIterable): pyBool | Suspension;
        export function all(iter: pyIterable): pyBool | Suspension;
        export function sum(iter: pyIterable, start?: pyObject): pyObject | Suspension;
        export function abs<T extends pyFloat | pyInt>(obj: T): T;
        export function abs(obj: pyObject): pyObject;
        export function ord(x: pyBytes | pyStr): pyInt;
        export function chr(x: pyInt): pyStr;
        export function hex(x: pyObject): pyStr;
        export function oct(x: pyObject): pyStr;
        export function bin(x: pyObject): pyStr;
        export function dir(obj?: pyObject): pyList<pyStr> | Suspension;
        export function repr(obj: pyObject): pyStr;
        export function format(obj: pyObject, formatSpec?: pyStr): pyStr;
        export function ascii(obj: pyObject): pyStr;
        export function divmod(a: pyObject, b: pyObject): pyTuple | pyObject;
        export function pow(v: pyObject, w: pyObject, z?: pyObject): pyObject;
        export function sorted(
            iter: pyIterable,
            cmp?: pyCallable | pyNoneType,
            key?: pyCallable | pyNoneType,
            reverse?: pyBool
        ): pyList | Suspension;
        export function id(obj: pyObject): pyInt;
        export function callable(obj: pyObject): pyBool;
        export function iter<T = pyObject>(obj: pyIterable<T> | pyObject): pyIterator<T>;
        export function iter(callable: pyCallable, sentinel: pyObject): pyIterator;
        export function next_<T = pyObject>(iter: pyIterator<T>, default_?: pyObject): T | pyObject | Suspension;
        export function open(filename: pyStr, mode?: pyStr, bufsize?: pyInt): pyFile;
        export function input(prompt?: string | pyStr): pyStr | Suspension;
        export function raw_input(prompt?: string | pyStr): pyStr | Suspension;
        export function globals(): pyDict<pyStr, pyObject>;
        export function jseval(evalcode: pyStr | string): pyObject;

        export function isinstance(obj: pyObject, type: pyType | pyUnionType | pyTuple | pyObject): pyBool;
        export function issubclass(obj: pyType, type: pyType | pyUnionType | pyTuple | pyObject): pyBool;

        export function compile(
            source: pyStr,
            filename: pyStr,
            mode: pyStr,
            flags?: pyInt,
            dont_inherit?: pyBool,
            optimize?: pyInt
        ): pyObject | Suspension;
        export function exec(
            code: string | pyStr | pyObject,
            gbl?: Record<string, pyObject>,
            loc?: Record<string, pyObject>
        ): Record<string, pyObject> | Suspension;

        const _eval: (
            code: string | pyStr | pyObject,
            gbl?: Record<string, pyObject>,
            loc?: Record<string, pyObject>
        ) => pyObject | Suspension;
        export { _eval as eval };

        export function hasattr(obj: pyObject, attr: pyStr): pyBool | Suspension;
        export function getattr(obj: pyObject, attr: pyStr, default_?: pyObject): pyObject | Suspension;
        export function setattr(obj: pyObject, attr: pyStr, value: pyObject): pyNoneType | Suspension;
        export function delattr(obj: pyObject, attr: pyStr): pyNoneType | Suspension;
        export function hash(obj: pyObject): pyInt;
        export function print(args: Args, kws?: Kws): pyObject | Suspension | undefined;
        export function __import__(
            name: string | pyStr,
            globals?: Record<string, any>,
            locals?: Record<string, any>,
            fromlist?: string[] | null,
            level?: number | null
        ): pyModule | Suspension;

        export function getExcInfo(e: pyBaseException): pyTuple;
        export function makeGenerator(next: (data: any) => any, data?: any): pyGenerator;
        export const structseq_types: Record<string, pyNewableType<pyTuple>>;
        export function make_structseq(
            module: string,
            name: string,
            visible_fields: Record<string, string>,
            hidden_fields?: Record<string, string>,
            doc?: string | null
        ): pyNewableType<pyTuple>;
    }

    // =========================================================================
    // Sk.misceval
    // =========================================================================

    type ChainedFns<T, R> =
        | [...((prevRet: T) => T | Suspension)[], (prevRet: T) => R]
        | ((prevRet: T) => T | Suspension)[]
        | [(prevRet: T) => R]
        | [];

    export namespace misceval {
        export function callsimArray<T = pyObject>(callable: pyCallable<T> | pyObject, args?: Args, kws?: Kws): T;
        export function callsimOrSuspendArray<T = pyObject>(
            callable: pyCallable<T> | pyObject,
            args?: Args,
            kws?: Kws
        ): T | Suspension;

        /** @deprecated use callsimArray */
        export function call(
            func: pyObject,
            kwdict?: pyDict | undefined | null,
            varargseq?: pyTuple | undefined | null,
            kws?: Kws,
            ...args: Args
        ): pyObject;

        /** @deprecated use callsimArray */
        export function callsim(callable: pyObject, ...args: Args): pyObject;
        /** @deprecated use callsimOrSuspendArray */
        export function callsimOrSuspend(callable: pyObject, ...args: Args): pyObject | Suspension;
        /** @deprecated use callsimOrSuspendArray */
        export function callOrSuspend(
            func: pyObject,
            kwdict?: pyDict | undefined | null,
            varargseq?: pyTuple | undefined | null,
            kws?: Kws,
            ...args: Args
        ): pyObject | Suspension;

        /** @deprecated use callsimOrSuspendArray */
        export function applyOrSuspend(
            func: pyObject,
            kwdict: pyDict | undefined | null,
            varargseq: pyTuple | undefined | null,
            kws: Kws | undefined,
            args: Args
        ): pyObject | Suspension;

        /** @deprecated use callsimArray */
        export function apply(
            func: pyObject,
            kwdict: pyDict | undefined | null,
            varargseq: pyTuple | undefined | null,
            kws: Kws | undefined,
            args: Args
        ): pyObject;

        export function callAsync<T = pyObject>(
            suspensionHandlers: SuspensionHandlers | null | undefined,
            func: pyObject | pyCallable<T | Suspension>,
            kwdict?: pyDict | null,
            varargseq?: pyTuple | null,
            kws?: Kws,
            ...args: Args
        ): Promise<Exclude<T, Suspension>>;

        export function callsimAsync<T = pyObject>(
            suspensionHandlers: SuspensionHandlers | null | undefined,
            func: pyObject | pyCallable<T | Suspension>,
            ...args: Args
        ): Promise<Exclude<T, Suspension>>;

        export function applyAsync<T = pyObject>(
            suspensionHandlers: SuspensionHandlers | null | undefined,
            func: pyObject | pyCallable<T | Suspension>,
            kwdict?: pyDict | null,
            varargseq?: pyTuple | null,
            kws?: Kws,
            args?: Args
        ): Promise<Exclude<T, Suspension>>;

        export function chain<T, A, B, C, D, E>(
            initArg: T,
            f1: (prevRet: UnwrapSuspension<T>) => A,
            f2: (prevRet: UnwrapSuspension<A>) => B,
            f3: (prevRet: UnwrapSuspension<B>) => C,
            f4: (prevRet: UnwrapSuspension<C>) => D,
            f5: (prevRet: UnwrapSuspension<D>) => E
        ): UnwrapSuspension<E> | Suspension;
        export function chain<T, A, B, C, D>(
            initArg: T,
            f1: (prevRet: UnwrapSuspension<T>) => A,
            f2: (prevRet: UnwrapSuspension<A>) => B,
            f3: (prevRet: UnwrapSuspension<B>) => C,
            f4: (prevRet: UnwrapSuspension<C>) => D
        ): UnwrapSuspension<D> | Suspension;
        export function chain<T, A, B, C>(
            initArg: T,
            f1: (prevRet: UnwrapSuspension<T>) => A,
            f2: (prevRet: UnwrapSuspension<A>) => B,
            f3: (prevRet: UnwrapSuspension<B>) => C
        ): UnwrapSuspension<C> | Suspension;
        export function chain<T, A, B>(
            initArg: T,
            f1: (prevRet: UnwrapSuspension<T>) => A,
            f2: (prevRet: UnwrapSuspension<A>) => B
        ): UnwrapSuspension<B> | Suspension;
        export function chain<T, A>(initArg: T, f1: (prevRet: UnwrapSuspension<T>) => A): UnwrapSuspension<A> | Suspension;
        export function chain<T = any, R = any>(
            initArg: T | Suspension,
            ...chainedFns: ChainedFns<T, R>
        ): R | Suspension;
        export function chain<R = any>(initArg: any, ...chainedFns: ChainedFns<any, R>): R | Suspension;

        export function tryCatch<R1 = any, R2 = R1>(
            fn: () => R1,
            catchFn: (e: any) => R2
        ): UnwrapSuspension<R1> | UnwrapSuspension<R2> | Suspension;

        export function tryFinally<R = any>(tryFn: () => R, cleanUp: () => any): UnwrapSuspension<R> | Suspension;

        export function retryOptionalSuspensionOrThrow<T = any>(obj: T, message?: string): UnwrapSuspension<T>;

        export function promiseToSuspension<R = any>(p: Promise<R>): Suspension<PromiseSuspensionData<R>, R>;

        export function asyncToPromise<R>(
            suspFn: () => R,
            suspHandlers?: SuspensionHandlers | null
        ): Promise<UnwrapSuspension<R>>;

        export let defaultHandlers: SuspensionHandlers;

        export function iterFor<T = pyObject, R = void>(
            iterator: pyIterator<T> | { tp$iternext(canSuspend?: boolean): T | Suspension | undefined },
            forFn: (currentValue: T, prevRet: R) => R | Suspension | Break<R>,
            initial?: R
        ): R | Suspension;

        export function iterArray<T extends readonly any[], R = void>(
            args: T,
            forFn: (currentValue: ElementType<T>, prevRet: R) => R | Suspension | Break<R>,
            initial?: R
        ): R | Suspension;

        export function arrayFromIterable<T = pyObject>(iterable: pyIterable<T> | pyObject, canSuspend?: false): T[];
        export function arrayFromIterable<T = pyObject>(
            iterable: pyIterable<T> | pyObject,
            canSuspend: true
        ): T[] | Suspension;
        export function arrayFromIterable<T = pyObject>(
            iterable: pyIterable<T> | pyObject,
            canSuspend?: boolean
        ): T[] | Suspension;

        export function isIndex(obj: any): boolean;
        export function asIndex(obj: any): number | bigint | undefined;
        export function asIndexOrThrow(obj: pyObject | number, msg?: string): number | bigint;
        export function asIndexSized(obj: pyObject | number, Err?: pyExceptionConstructor | null, msg?: string): number;

        export function isTrue(obj: any): boolean;
        export function objectRepr(obj: any): string;
        export function opAllowsEquality(op: RichCompareOp): boolean;
        export function loadname(name: string, other: Record<string, pyObject>): pyObject;

        export function richCompareBool(a: pyObject, b: pyObject, cmpOp: RichCompareOp, canSuspend?: false): boolean;
        export function richCompareBool(
            a: pyObject,
            b: pyObject,
            cmpOp: RichCompareOp,
            canSuspend: true
        ): boolean | Suspension;
        export function richCompareBool(
            a: pyObject,
            b: pyObject,
            cmpOp: RichCompareOp,
            canSuspend?: boolean
        ): boolean | Suspension;

        export type Suspension<Data = unknown, Result = any> = Sk.Suspension<Data, Result>;
        export const Suspension: SuspensionConstructor;
        export type Break<T = any> = Sk.Break<T>;
        export const Break: BreakConstructor;

        export function buildClass<B extends pyType>(
            globals: Record<string, pyObject>,
            body: (
                gbl: Record<string, pyObject>,
                loc: Record<string, pyObject>,
                cell?: Record<string, any>
            ) => pyCell | void,
            name: string,
            bases: [B],
            cell?: Record<string, any>,
            kws?: Kws,
            closure2?: Record<string, any>
        ): B;
        export function buildClass<T extends pyObject = pyObject>(
            globals: Record<string, pyObject>,
            body: (
                gbl: Record<string, pyObject>,
                loc: Record<string, pyObject>,
                cell?: Record<string, any>
            ) => pyCell | void,
            name: string,
            bases?: [pyNewableType<T>] | pyType[] | pyObject[],
            cell?: Record<string, any>,
            kws?: Kws,
            closure2?: Record<string, any>
        ): pyNewableType<T>;

        export const iterator: pyIteratorFactoryType;
    }

    // =========================================================================
    // Sk.ffi
    // =========================================================================

    export namespace ffi {
        export type ToPy<T> = T extends pyObject
            ? T
            : T extends string
              ? pyStr
              : T extends null | undefined
                ? pyNoneType
                : T extends boolean
                  ? pyBool
                  : T extends bigint
                    ? pyInt
                    : T extends number
                      ? pyInt | pyFloat
                      : T extends Uint8Array
                        ? pyBytes
                        : T extends Array<infer U>
                          ? pyList<ToPy<U>>
                          : T extends Set<infer U>
                            ? pySet<ToPy<U>>
                            : T extends Map<infer K, infer V>
                              ? pyDict<ToPy<K>, ToPy<V>>
                              : T extends Record<string, unknown>
                                ? pyDict<pyStr, pyObject>
                                : pyObject;

        export function toPy<T = any>(obj: T, hooks?: ToPyHooks): T extends Suspension ? T : ToPy<T>;

        export type RecursiveToJs<T> = unknown extends T
            ? any
            : T extends pyStr
              ? string
              : T extends pyNoneType
                ? null
                : T extends pyBool
                  ? boolean
                  : T extends pyInt
                    ? number | bigint
                    : T extends pyFloat
                      ? number
                      : T extends pyTuple | pyList
                        ? RecursiveToJs<T["v"][number]>[]
                        : T extends pyBytes
                          ? Uint8Array
                          : T extends pyDict<any, infer V>
                            ? Record<string, RecursiveToJs<V>>
                            : T extends pySet<infer U>
                              ? Set<RecursiveToJs<U>>
                              : T extends pyProxy<infer U>
                                ? U
                                : T extends pyObject
                                  ? unknown
                                  : T;

        export function toJs<T = any>(obj: T, hooks?: ToJsHooks): RecursiveToJs<T>;

        export function proxy<T = any>(obj: T, flags?: ProxyFlags): pyProxy<T>;

        /** @deprecated use Sk.ffi.toPy */
        export const remapToPy: typeof toPy;
        /** @deprecated use Sk.ffi.toJs */
        export const remapToJs: typeof toJs;

        export function remapToJsOrWrap<T = any>(obj: T): RecursiveToJs<T>;

        export function isTrue(obj: any): boolean;
        export function toJsString(obj: any): string;
        export function toJsNumber(obj: any): number;
        export function toJsArray(obj: pyIterable | Iterable<any>, hooks?: ToJsHooks): any[];
        export function toJsHashMap(dict: pyDict, hooks?: ToJsHooks): Record<string, any>;

        export function toPyDict(obj: Record<string, any>, hooks?: ToPyHooks): pyDict<pyStr, pyObject>;
        export function toPyFloat(num: number | string | pyObject): pyFloat;
        export function toPyInt(num: number | bigint | string): pyInt;
        export function toPyNumber(obj: number | bigint | string): pyInt | pyFloat;
        export function toPyStr(obj: any): pyStr;
        export function toPyList(obj: Iterable<any>, hooks?: ToPyHooks): pyList;
        export function toPyTuple(obj: Iterable<any>, hooks?: ToPyHooks): pyTuple;
        export function toPySet(obj: Iterable<any>, hooks?: ToPyHooks): pySet;
        export function numberToPy(val: number): pyInt | pyFloat;
    }

    // =========================================================================
    // Sk.generic
    // =========================================================================

    // Sk.generic.new is both a factory (`Sk.generic.new(MyType)`) and a sentinel checked by `setUpSlots`.
    type GenericNew = ((this: pyObject, args: Args, kws?: Kws) => pyObject | Suspension) &
        (<T extends pyObject>(builtin: pyNewableType<T>) => (this: T, args: Args, kws?: Kws) => T);

    export namespace generic {
        export function getAttr(this: pyObject, attr: pyStr, canSuspend?: false): pyObject | undefined;
        export function getAttr(this: pyObject, attr: pyStr, canSuspend: true): pyObject | Suspension | undefined;
        export function getAttr(this: pyObject, attr: pyStr, canSuspend?: boolean): pyObject | Suspension | undefined;

        export function setAttr(this: pyObject, attr: pyStr, val: pyObject | undefined, canSuspend?: false): void;
        export function setAttr(
            this: pyObject,
            attr: pyStr,
            val: pyObject | undefined,
            canSuspend: true
        ): void | Suspension;
        export function setAttr(
            this: pyObject,
            attr: pyStr,
            val: pyObject | undefined,
            canSuspend?: boolean
        ): void | Suspension;

        const _new: GenericNew;
        export { _new as new };

        export const newMethodDef: MethDef<pyType>;
        export function selfIter<T extends pyIterator>(this: T): T;
        export function iterNextWithArrayCheckSize(this: pyObject): pyObject | undefined;
        export function iterNextWithArray(this: pyObject): pyObject | undefined;
        export const iterLengthHintWithArrayMethodDef: MethDef<pyObject>;
        export const iterReverseLengthHintMethodDef: MethDef<pyObject>;

        export const getSetDict: {
            $get(this: pyObject): pyDict;
            $set(this: pyObject, value: pyObject | undefined): void;
            $doc: string;
            $name: string;
        };

        export function seqCompare(this: pyObject, other: pyObject, op: CompareOp): boolean | pyNotImplementedType;
        export const classGetItem: {
            __class_getitem__: ClassMethDef<pyType>;
        };
    }

    // =========================================================================
    // Sk.abstr
    // =========================================================================

    export namespace abstr {
        export function buildNativeClass<T extends pyNewableType>(
            name: string,
            options: NativeClassDefn<InstanceOverloadType<T>, T>
        ): T;

        export function buildIteratorClass<T extends pyNewableType>(
            name: string,
            options: NativeIteratorDefn<InstanceOverloadType<T>, T>
        ): T;

        export function setUpModuleMethods<M extends Record<string, pyObject>>(
            modName: string,
            modDict: M,
            methDefs: { [methName: string]: MethDef<any> }
        ): M;

        export function setUpInheritance(
            childName: string,
            child: Function,
            parent?: pyType | null,
            metaclass?: pyType
        ): void;
        export function setUpBuiltinMro(child: Function): void;
        export function setUpSlots(klass: Function, slots?: Partial<SlotDefs<any>>): void;
        export function setUpMethods(klass: Function, methods?: Record<string, MethDef<any>>): void;
        export function setUpGetSets(klass: Function, getsets?: Record<string, GetSetDef<any>>): void;
        export function setUpClassMethods(klass: Function, methods?: Record<string, ClassMethDef<any>>): void;
        export function markUnhashable(thisClass: pyType): void;

        export function gattr<R extends pyObject = pyObject>(obj: pyObject, attr: pyStr, canSuspend?: false): R;
        export function gattr<R extends pyObject = pyObject>(
            obj: pyObject,
            attr: pyStr,
            canSuspend: true
        ): R | Suspension;
        export function gattr<R extends pyObject = pyObject>(
            obj: pyObject,
            attr: pyStr,
            canSuspend?: boolean
        ): R | Suspension;

        export function sattr(obj: pyObject, attr: pyStr, val: pyObject | undefined, canSuspend?: false): void;
        export function sattr(
            obj: pyObject,
            attr: pyStr,
            val: pyObject | undefined,
            canSuspend: true
        ): void | Suspension;
        export function sattr(
            obj: pyObject,
            attr: pyStr,
            val: pyObject | undefined,
            canSuspend?: boolean
        ): void | Suspension;

        export function iter<T = pyObject>(obj: pyIterable<T> | pyObject): pyIterator<T>;
        export function iternext<T = pyObject>(it: pyIterator<T>, canSuspend?: false): T | undefined;
        export function iternext<T = pyObject>(it: pyIterator<T>, canSuspend: true): T | Suspension | undefined;
        export function iternext<T = pyObject>(it: pyIterator<T>, canSuspend?: boolean): T | Suspension | undefined;

        export function lookupSpecial<R = pyObject | undefined>(obj: pyObject, attr: pyStr): R;
        export function lookupAttr<R = pyObject | undefined>(obj: pyObject, attr: pyStr): R;
        export function typeLookup<R = pyObject | undefined>(obj: pyType, attr: pyStr): R;

        export function objectGetItem<R = pyObject>(obj: pyObject, item: pyObject, canSuspend?: false): R;
        export function objectGetItem<R = pyObject>(
            obj: pyObject,
            item: pyObject,
            canSuspend: true
        ): R | Suspension;
        export function objectGetItem<R = pyObject>(
            obj: pyObject,
            item: pyObject,
            canSuspend?: boolean
        ): R | Suspension;

        export function objectSetItem(obj: pyObject, item: pyObject, val: pyObject, canSuspend?: false): void;
        export function objectSetItem(
            obj: pyObject,
            item: pyObject,
            val: pyObject,
            canSuspend: true
        ): void | Suspension;
        export function objectSetItem(
            obj: pyObject,
            item: pyObject,
            val: pyObject,
            canSuspend?: boolean
        ): void | Suspension;

        export function objectDelItem(obj: pyObject, item: pyObject, canSuspend?: false): void;
        export function objectDelItem(obj: pyObject, item: pyObject, canSuspend: true): void | Suspension;
        export function objectDelItem(obj: pyObject, item: pyObject, canSuspend?: boolean): void | Suspension;

        export function objectFormat(obj: pyObject, formatSpec?: pyStr): pyStr;
        export function objectHash(obj: pyObject): number;
        export function objectAdd(a: pyObject, b: pyObject): pyObject;
        export function objectNegative(obj: pyObject): pyObject;
        export function objectPositive(obj: pyObject): pyObject;

        export function typeName(obj: pyObject): string;

        export function copyKeywordsToNamedArgs(
            funcName: string,
            varnames: (string | null)[],
            args: Args,
            kws?: Kws,
            defaults?: any[]
        ): any[];
        export function checkArgsLen(funcName: string, args: Args, minargs: number, maxargs?: number): void;
        export function checkOneArg(funcName: string, args: Args, kws?: Kws): void;
        export function checkNoArgs(funcName: string, args: Args, kws?: Kws): void;
        export function checkNoKwargs(funcName: string, kws?: Kws): void;

        export function numberBinOp(a: pyObject, b: pyObject, op: BinOp): pyObject;
        export function numberInplaceBinOp(a: pyObject, b: pyObject, op: BinOp): pyObject;
        export function numberUnaryOp(a: pyObject, op: UnaryOp): pyObject;

        export function sequenceContains(seq: pyObject, v: pyObject, canSuspend?: false): boolean;
        export function sequenceContains(seq: pyObject, v: pyObject, canSuspend: true): boolean | Suspension;
        export function sequenceContains(seq: pyObject, v: pyObject, canSuspend?: boolean): boolean | Suspension;
        export function sequenceConcat(s: pyObject, o: pyObject): pyObject;
        export function sequenceInPlaceConcat(s: pyObject, o: pyObject): pyObject;
        export function sequenceGetIndexOf(seq: pyObject, ob: pyObject): pyInt;
        export function sequenceGetCountOf(seq: pyObject, ob: pyObject): pyInt;
        export function sequenceGetItem(seq: pyObject, i: pyObject | number, canSuspend?: false): pyObject;
        export function sequenceGetItem(
            seq: pyObject,
            i: pyObject | number,
            canSuspend: true
        ): pyObject | Suspension;
        export function sequenceGetItem(
            seq: pyObject,
            i: pyObject | number,
            canSuspend?: boolean
        ): pyObject | Suspension;
        export function sequenceSetItem(seq: pyObject, i: pyObject | number, x: pyObject, canSuspend?: false): void;
        export function sequenceSetItem(
            seq: pyObject,
            i: pyObject | number,
            x: pyObject,
            canSuspend: true
        ): void | Suspension;
        export function sequenceSetItem(
            seq: pyObject,
            i: pyObject | number,
            x: pyObject,
            canSuspend?: boolean
        ): void | Suspension;
        export function sequenceDelItem(seq: pyObject, i: pyObject, canSuspend?: false): void;
        export function sequenceDelItem(seq: pyObject, i: pyObject, canSuspend: true): void | Suspension;
        export function sequenceDelItem(seq: pyObject, i: pyObject, canSuspend?: boolean): void | Suspension;
        export function sequenceGetSlice(seq: pyObject, i1: any, i2: any): pyObject;
        export function sequenceDelSlice(seq: pyObject, i1: any, i2: any): void;
        export function sequenceSetSlice(seq: pyObject, i1: any, i2: any, x: pyObject): void;
        export function sequenceUnpack(
            seq: pyObject,
            breakIdx: number,
            numvals: number,
            hasStar: boolean
        ): pyObject[] | Suspension;

        export function mappingUnpackIntoKeywordArray(
            jsArray: Kws,
            pyMapping: pyObject,
            pyCodeObject?: { $qualname?: string }
        ): void | Suspension;
        export function keywordArrayFromPyDict(d: pyDict): Kws;
        export function keywordArrayToPyDict(kws: Kws): pyDict<pyStr, pyObject>;
    }

    // =========================================================================
    // Top-level Sk Runtime API
    // =========================================================================

    export const build: BuildInfo;
    export const global: Record<string, any>;
    export const inBrowser: boolean;

    export function exportSymbol(name: string, object: any): void;
    export function isArrayLike(object: any): boolean;
    export function js_beautify(code: string): string;

    export let sysmodules: pyDict<pyStr, pyModule>;
    export let sysargv: string[];
    export let syspath: string[];
    export let realsyspath: pyList<pyStr> | undefined;
    export let globals: Record<string, pyObject> | undefined;
    export let builtins: Record<string, pyObject>;
    export let builtinFiles: { files: Record<string, string> } | undefined;

    export function getSysArgv(): string[];

    export function unfixReserved(name: string): string;
    export function fixReserved(name: string): string;
    export function mangleName(priv: pyStr | null, ident: pyStr): pyStr;

    export function configure(options: ConfigureOptions): void;
    export function importSetUpPath(canSuspend?: boolean): void;

    export function importMain(name: string, dumpJS?: boolean, canSuspend?: false): pyModule;
    export function importMain(name: string, dumpJS?: boolean, canSuspend?: boolean): pyModule | Suspension;

    export function importMainWithBody(name: string, dumpJS?: boolean, body?: string, canSuspend?: false): pyModule;
    export function importMainWithBody(
        name: string,
        dumpJS?: boolean,
        body?: string,
        canSuspend?: boolean
    ): pyModule | Suspension;

    export function importBuiltinWithBody(name: string, dumpJS?: boolean, body?: string, canSuspend?: false): pyModule;
    export function importBuiltinWithBody(
        name: string,
        dumpJS?: boolean,
        body?: string,
        canSuspend?: boolean
    ): pyModule | Suspension;

    /** Imports a module by name using dot notation and returns the top-level module. */
    export function importModule(name: string, dumpJS?: boolean, canSuspend?: false): pyModule;
    export function importModule(name: string, dumpJS?: boolean, canSuspend?: boolean): pyModule | Suspension;

    export function importStar(
        module: pyModule,
        loc: Record<string, pyObject>,
        global?: Record<string, pyObject>
    ): void;

    /** @internal */
    export function importModuleInternal_(
        name: string,
        dumpJS?: boolean,
        modname?: string,
        suppliedPyBody?: string,
        relativeToPackage?: pyModule,
        returnUndefinedOnTopLevelNotFound?: boolean,
        canSuspend?: boolean
    ): pyModule | Suspension | undefined;

    export let onBeforeImport: ((name: string) => boolean | string | void) | undefined;
    export let onAfterImport: ((name: string) => void) | undefined;

    export function compile(
        source: string,
        filename: string,
        mode: "exec" | "eval" | "single",
        canSuspend?: boolean
    ): CompiledModule;
    export function resetCompiler(): void;

    export function parse(filename: string, input: string): { cst: any; flags: number };
    export function astFromParse(cst: any, filename: string, flags: number): any;
    export function symboltable(ast: any, filename: string): any;

    export const astnodes: {
        Expr: any;
        Module: any;
        [key: string]: any;
    };

    export const python3: FutureFlags;
    export const python2: FutureFlags;
    export let __future__: FutureFlags;

    export let execLimit: number | null;
    export let yieldLimit: number | null;
    export let execStart: number | Date | undefined;
    export let lastYield: number | Date | undefined;
    export let retainGlobals: boolean;
    export let debugging: boolean;
    export let killableWhile: boolean;
    export let killableFor: boolean;
    export let nonreadopen: boolean;
    export let fileopen: ((file: pyFile) => void) | undefined;
    export let filewrite: ((file: pyFile, str: pyStr) => void) | undefined;
    export let imageProxy: string | ((url: string) => string);
    export let inputfunTakesPrompt: boolean;
    export let signals: Signals | null;

    export let output: (text: string) => void;
    export let debugout: (...args: any[]) => void;
    export let read: (filename: string) => string | Suspension;
    export let inputfun: (prompt?: string) => string | Promise<string> | Suspension;
    export let uncaughtException: (err: unknown) => void;
    export let timeoutMsg: () => string;
    export let breakpoints: (
        filename: string,
        lineno: number,
        colno: number,
        globals: Record<string, pyObject>,
        locals: Record<string, pyObject>
    ) => boolean;
    export let setTimeout: (fn: () => void, timeout: number) => void;
}

export as namespace Sk;
export = Sk;
