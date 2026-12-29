<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class DatabaseBackupService
{
    public function create(): string
    {
        abort_unless(DB::connection()->getDriverName() === 'mysql', 503, 'Automated backups are currently supported only for MySQL databases.');

        $disk = Storage::disk('local');
        $disk->makeDirectory('backups');
        $filename = 'wait-backup-'.now()->format('Ymd-His').'-'.bin2hex(random_bytes(3)).'.sql';
        $path = $disk->path('backups/'.$filename);
        $handle = fopen($path, 'wb');

        if ($handle === false) {
            throw new RuntimeException('Could not create the backup file.');
        }

        try {
            $write = static function (string $contents) use ($handle): void {
                if (fwrite($handle, $contents) === false) {
                    throw new RuntimeException('Could not write the backup file.');
                }
            };
            $pdo = DB::connection()->getPdo();
            $tables = DB::select('SHOW FULL TABLES');

            $write("-- DOST-WAIT MySQL backup\nSET FOREIGN_KEY_CHECKS=0;\nSTART TRANSACTION WITH CONSISTENT SNAPSHOT;\n");

            foreach ($tables as $tableRow) {
                $tableValues = array_values((array) $tableRow);
                if (strtoupper((string) ($tableValues[1] ?? '')) !== 'BASE TABLE') {
                    continue;
                }
                $table = (string) $tableValues[0];
                $quotedTable = $this->quoteIdentifier($table);
                $createRow = DB::select('SHOW CREATE TABLE '.$quotedTable)[0] ?? null;

                if ($createRow === null) {
                    throw new RuntimeException("Could not read the schema for table {$table}.");
                }

                $createValues = array_values((array) $createRow);
                $write("\nDROP TABLE IF EXISTS {$quotedTable};\n".$createValues[1].";\n");

                foreach (DB::table($table)->cursor() as $row) {
                    $columns = [];
                    $values = [];
                    foreach ((array) $row as $column => $value) {
                        $columns[] = $this->quoteIdentifier((string) $column);
                        if ($value === null) {
                            $values[] = 'NULL';
                        } elseif (is_int($value) || is_float($value)) {
                            $values[] = (string) $value;
                        } else {
                            $quoted = $pdo->quote((string) $value);
                            if ($quoted === false) {
                                throw new RuntimeException("Could not encode a value from table {$table}.");
                            }
                            $values[] = $quoted;
                        }
                    }

                    $write('INSERT INTO '.$quotedTable.' ('.implode(', ', $columns).') VALUES ('.implode(', ', $values).");\n");
                }
            }

            $write("\nCOMMIT;\nSET FOREIGN_KEY_CHECKS=1;\n");
        } catch (Throwable $exception) {
            fclose($handle);
            $disk->delete('backups/'.$filename);
            throw $exception;
        }

        fclose($handle);

        return $filename;
    }

    private function quoteIdentifier(string $identifier): string
    {
        return '`'.str_replace('`', '``', $identifier).'`';
    }
}
