import { openDB, DBSchema, IDBPDatabase, IDBPTransaction, StoreValue, StoreKey } from 'idb';
import { DATABASE_SCHEMA, type Book, type Highlight, type Annotation, type ReadingSession, type KnowledgePoint, type CognitionHeatPoint, type SyncLog, type IncrementalSyncState, type ReadingSettings } from './types';

const DATABASE_NAME = 'AuraFlowDB';

interface AuraFlowDBSchema extends DBSchema {
  books: {
    key: string;
    value: Book;
    indexes: {
      'by-title': string;
      'by-author': string;
      'by-category': string;
      'by-tag': string;
      'by-last-read': number;
      'by-favorite': boolean;
      'by-synced': boolean;
      'by-sync-version': number;
    };
  };
  chapters: {
    key: string;
    value: { id: string; bookId: string; title: string; startPage: number; endPage: number; order: number; isCollapsed: boolean; createdAt: number };
    indexes: {
      'by-book': string;
      'by-book-order': [string, number];
    };
  };
  highlights: {
    key: string;
    value: Highlight;
    indexes: {
      'by-book': string;
      'by-book-page': [string, number];
      'by-color': string;
      'by-tag': string;
      'by-created': number;
      'by-deleted': boolean;
      'by-synced': boolean;
      'by-sync-version': number;
    };
  };
  annotations: {
    key: string;
    value: Annotation;
    indexes: {
      'by-book': string;
      'by-book-page': [string, number];
      'by-highlight': string;
      'by-type': string;
      'by-created': number;
      'by-deleted': boolean;
      'by-synced': boolean;
    };
  };
  readingSessions: {
    key: string;
    value: ReadingSession;
    indexes: {
      'by-book': string;
      'by-start-time': number;
      'by-created': number;
      'by-synced': boolean;
    };
  };
  knowledgePoints: {
    key: string;
    value: KnowledgePoint;
    indexes: {
      'by-book': string;
      'by-highlight': string;
      'by-mastery': string;
      'by-next-review': number;
      'by-last-review': number;
      'by-tag': string;
      'by-synced': boolean;
    };
  };
  cognitionHeatPoints: {
    key: string;
    value: CognitionHeatPoint;
    indexes: {
      'by-book': string;
      'by-book-page': [string, number];
      'by-timestamp': number;
      'by-event-type': string;
      'by-synced': boolean;
    };
  };
  retentionCurvePoints: {
    key: string;
    value: { id: string; knowledgePointId: string; timestamp: number; retention: number; eventType: string; source: string; createdAt: number };
    indexes: {
      'by-knowledge-point': string;
      'by-knowledge-point-timestamp': [string, number];
    };
  };
  syncLogs: {
    key: string;
    value: SyncLog;
    indexes: {
      'by-timestamp': number;
      'by-status': string;
    };
  };
  syncState: {
    key: string;
    value: IncrementalSyncState;
  };
  readingSettings: {
    key: string;
    value: ReadingSettings;
    indexes: {
      'by-user': string;
    };
  };
}

class DatabaseManager {
  private db: IDBPDatabase<AuraFlowDBSchema> | null = null;
  private isInitialized: boolean = false;
  private initPromise: Promise<void> | null = null;

  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.initDB();
    return this.initPromise;
  }

  private async initDB(): Promise<void> {
    try {
      this.db = await openDB<AuraFlowDBSchema>(DATABASE_NAME, DATABASE_SCHEMA.version, {
        upgrade: (db, oldVersion, newVersion, transaction) => {
          this.createStores(db, transaction);
        },
        blocked: () => {
          console.warn('Database is blocked by another tab');
        },
        blocking: () => {
          console.warn('Database is being upgraded in another tab');
          this.close();
        }
      });

      this.isInitialized = true;
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  private createStores(
    db: IDBPDatabase<AuraFlowDBSchema>,
    transaction: IDBPTransaction<AuraFlowDBSchema, ArrayLike<keyof AuraFlowDBSchema>, 'versionchange'>
  ): void {
    DATABASE_SCHEMA.stores.forEach((storeConfig) => {
      let store: ReturnType<typeof transaction.objectStore>;
      
      if (!db.objectStoreNames.contains(storeConfig.name)) {
        store = db.createObjectStore(storeConfig.name, {
          keyPath: storeConfig.keyPath
        });
      } else {
        store = transaction.objectStore(storeConfig.name);
      }

      const existingIndexes = store.indexNames;
      
      storeConfig.indexes.forEach((indexConfig) => {
        const indexName = this.getIndexName(storeConfig.name, indexConfig.name);
        
        if (!existingIndexes.contains(indexName)) {
          store.createIndex(indexName, indexConfig.keyPath, {
            unique: indexConfig.unique || false,
            multiEntry: indexConfig.multiEntry || false
          });
        }
      });
    });
  }

  private getIndexName(storeName: string, indexName: string): string {
    const indexMappings: Record<string, Record<string, string>> = {
      books: {
        'title': 'by-title',
        'author': 'by-author',
        'category': 'by-category',
        'tags': 'by-tag',
        'lastReadAt': 'by-last-read',
        'isFavorite': 'by-favorite',
        'isSynced': 'by-synced',
        'syncVersion': 'by-sync-version'
      },
      chapters: {
        'bookId': 'by-book',
        'bookId_order': 'by-book-order'
      },
      highlights: {
        'bookId': 'by-book',
        'bookId_page': 'by-book-page',
        'colorId': 'by-color',
        'tags': 'by-tag',
        'createdAt': 'by-created',
        'isDeleted': 'by-deleted',
        'isSynced': 'by-synced',
        'syncVersion': 'by-sync-version'
      },
      annotations: {
        'bookId': 'by-book',
        'bookId_page': 'by-book-page',
        'highlightId': 'by-highlight',
        'type': 'by-type',
        'createdAt': 'by-created',
        'isDeleted': 'by-deleted',
        'isSynced': 'by-synced'
      },
      readingSessions: {
        'bookId': 'by-book',
        'startTime': 'by-start-time',
        'createdAt': 'by-created',
        'isSynced': 'by-synced'
      },
      knowledgePoints: {
        'bookId': 'by-book',
        'highlightId': 'by-highlight',
        'masteryLevel': 'by-mastery',
        'nextOptimalReview': 'by-next-review',
        'lastReviewTime': 'by-last-review',
        'tags': 'by-tag',
        'isSynced': 'by-synced'
      },
      cognitionHeatPoints: {
        'bookId': 'by-book',
        'bookId_page': 'by-book-page',
        'timestamp': 'by-timestamp',
        'eventType': 'by-event-type',
        'isSynced': 'by-synced'
      },
      retentionCurvePoints: {
        'knowledgePointId': 'by-knowledge-point',
        'knowledgePointId_timestamp': 'by-knowledge-point-timestamp'
      },
      syncLogs: {
        'timestamp': 'by-timestamp',
        'status': 'by-status'
      },
      readingSettings: {
        'userId': 'by-user'
      }
    };

    return indexMappings[storeName]?.[indexName] || indexName;
  }

  async ensureInitialized(): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }
    if (!this.db) {
      throw new Error('Database not initialized');
    }
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.isInitialized = false;
      console.log('Database connection closed');
    }
  }

  async clearAllData(): Promise<void> {
    await this.ensureInitialized();
    if (!this.db) return;

    const transaction = this.db.transaction([
      'books', 'chapters', 'highlights', 'annotations',
      'readingSessions', 'knowledgePoints', 'cognitionHeatPoints',
      'retentionCurvePoints', 'syncLogs', 'syncState', 'readingSettings'
    ], 'readwrite');

    for (const storeName of transaction.storeNames) {
      const store = transaction.objectStore(storeName);
      await store.clear();
    }

    console.log('All database data cleared');
  }

  getDB(): IDBPDatabase<AuraFlowDBSchema> | null {
    return this.db;
  }

  isReady(): boolean {
    return this.isInitialized && this.db !== null;
  }

  async transaction<T>(
    storeNames: Array<keyof AuraFlowDBSchema>,
    mode: 'readonly' | 'readwrite',
    callback: (tx: IDBPTransaction<AuraFlowDBSchema, ArrayLike<keyof AuraFlowDBSchema>, typeof mode>) => Promise<T>
  ): Promise<T> {
    await this.ensureInitialized();
    if (!this.db) throw new Error('Database not available');

    const tx = this.db.transaction(storeNames, mode);
    const result = await callback(tx);
    await tx.done;
    return result;
  }

  async get<T extends keyof AuraFlowDBSchema>(
    storeName: T,
    key: StoreKey<AuraFlowDBSchema, T>
  ): Promise<StoreValue<AuraFlowDBSchema, T> | undefined> {
    await this.ensureInitialized();
    if (!this.db) return undefined;
    return this.db.get(storeName, key);
  }

  async getAll<T extends keyof AuraFlowDBSchema>(
    storeName: T
  ): Promise<StoreValue<AuraFlowDBSchema, T>[]> {
    await this.ensureInitialized();
    if (!this.db) return [];
    return this.db.getAll(storeName);
  }

  async put<T extends keyof AuraFlowDBSchema>(
    storeName: T,
    value: StoreValue<AuraFlowDBSchema, T>
  ): Promise<StoreKey<AuraFlowDBSchema, T>> {
    await this.ensureInitialized();
    if (!this.db) throw new Error('Database not available');
    return this.db.put(storeName, value);
  }

  async putMany<T extends keyof AuraFlowDBSchema>(
    storeName: T,
    values: StoreValue<AuraFlowDBSchema, T>[]
  ): Promise<void> {
    await this.transaction([storeName], 'readwrite', async (tx) => {
      const store = tx.objectStore(storeName);
      for (const value of values) {
        await store.put(value);
      }
    });
  }

  async delete<T extends keyof AuraFlowDBSchema>(
    storeName: T,
    key: StoreKey<AuraFlowDBSchema, T>
  ): Promise<void> {
    await this.ensureInitialized();
    if (!this.db) return;
    return this.db.delete(storeName, key);
  }

  async count<T extends keyof AuraFlowDBSchema>(
    storeName: T
  ): Promise<number> {
    await this.ensureInitialized();
    if (!this.db) return 0;
    return this.db.count(storeName);
  }

  async clear<T extends keyof AuraFlowDBSchema>(
    storeName: T
  ): Promise<void> {
    await this.ensureInitialized();
    if (!this.db) return;
    return this.db.clear(storeName);
  }
}

let globalInstance: DatabaseManager | null = null;

export function getDatabaseManager(): DatabaseManager {
  if (!globalInstance) {
    globalInstance = new DatabaseManager();
  }
  return globalInstance;
}

export function destroyDatabaseManager(): void {
  if (globalInstance) {
    globalInstance.close();
    globalInstance = null;
  }
}

export { DatabaseManager };
export type { AuraFlowDBSchema };
