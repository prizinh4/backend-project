import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Task } from './task.entity';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly repo: Repository<Task>,
    private readonly dataSource: DataSource,
  ) {}

  async create(ownerId: number, title: string, done = false) {
    const task = this.repo.create({ ownerId, title, done });
    return this.repo.save(task);
  }

  async findAll(ownerId: number, page = 1, limit = 10) {
    // leitura pode ir para replica (igual users)
    const slave = this.dataSource.createQueryRunner('slave');
    try {
      await slave.connect();
      const [data, total] = await slave.manager.getRepository(Task).findAndCount({
        where: { ownerId },
        order: { createdAt: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      });
      return { data, total, page, last_page: Math.ceil(total / limit) };
    } finally {
      await slave.release();
    }
  }

  async update(ownerId: number, id: number, patch: Partial<Pick<Task, 'title' | 'done'>>) {
    const existing = await this.repo.findOne({ where: { id, ownerId } });
    if (!existing) throw new NotFoundException('Task not found');
    Object.assign(existing, patch);
    return this.repo.save(existing);
  }

  async remove(ownerId: number, id: number) {
    const existing = await this.repo.findOne({ where: { id, ownerId } });
    if (!existing) throw new NotFoundException('Task not found');
    await this.repo.remove(existing);
    return { ok: true };
  }
}