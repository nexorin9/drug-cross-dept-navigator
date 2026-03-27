/**
 * 自定义错误类定义
 */

/**
 * 验证错误 - 输入数据验证失败时抛出
 */
export class ValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';
  public readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    Error.captureStackTrace(this, this.constructor);
  }

  toString(): string {
    return `ValidationError${this.field ? ` (${this.field})` : ''}: ${this.message}`;
  }
}

/**
 * 数据格式错误 - CSV/JSON 等数据格式解析失败时抛出
 */
export class DataFormatError extends Error {
  public readonly code = 'DATA_FORMAT_ERROR';
  public readonly filePath?: string;
  public readonly line?: number;

  constructor(message: string, filePath?: string, line?: number) {
    super(message);
    this.name = 'DataFormatError';
    this.filePath = filePath;
    this.line = line;
    Error.captureStackTrace(this, this.constructor);
  }

  toString(): string {
    let result = `DataFormatError: ${this.message}`;
    if (this.filePath) {
      result += ` (文件: ${this.filePath}${this.line ? `, 行: ${this.line}` : ''})`;
    }
    return result;
  }
}

/**
 * LLM 错误 - LLM API 调用失败时抛出
 */
export class LLMError extends Error {
  public readonly code = 'LLM_ERROR';
  public readonly statusCode?: number;
  public readonly isRetryable: boolean;

  constructor(message: string, statusCode?: number, isRetryable: boolean = false) {
    super(message);
    this.name = 'LLMError';
    this.statusCode = statusCode;
    this.isRetryable = isRetryable;
    Error.captureStackTrace(this, this.constructor);
  }

  toString(): string {
    let result = `LLMError: ${this.message}`;
    if (this.statusCode) {
      result += ` (HTTP ${this.statusCode})`;
    }
    return result;
  }
}

/**
 * 文件操作错误 - 文件读写失败时抛出
 */
export class FileOperationError extends Error {
  public readonly code = 'FILE_OPERATION_ERROR';
  public readonly filePath?: string;
  public readonly operation: 'read' | 'write';

  constructor(message: string, operation: 'read' | 'write', filePath?: string) {
    super(message);
    this.name = 'FileOperationError';
    this.filePath = filePath;
    this.operation = operation;
    Error.captureStackTrace(this, this.constructor);
  }

  toString(): string {
    let result = `FileOperationError (${this.operation}): ${this.message}`;
    if (this.filePath) {
      result += ` (文件: ${this.filePath})`;
    }
    return result;
  }
}

/**
 * 药物未找到错误 - 查询的药物不在知识图谱中时抛出
 */
export class DrugNotFoundError extends Error {
  public readonly code = 'DRUG_NOT_FOUND';
  public readonly drugName: string;

  constructor(drugName: string) {
    super(`药物 "${drugName}" 不在知识图谱中`);
    this.name = 'DrugNotFoundError';
    this.drugName = drugName;
    Error.captureStackTrace(this, this.constructor);
  }

  toString(): string {
    return `DrugNotFoundError: ${this.message}`;
  }
}
